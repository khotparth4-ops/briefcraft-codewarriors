import zlib from 'node:zlib';
import { z } from 'zod';
import { AppError } from '../errors.js';
import { aiString, parseAiJson } from './json.js';

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB decoded cap
const MAX_PPTX_ENTRY_BYTES = 2 * 1024 * 1024;
const MAX_PPTX_TOTAL_BYTES = 4 * 1024 * 1024;
const MAX_PPTX_SLIDES = 200;

export const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  PPTX_MIME,
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/webm',
  'audio/ogg',
  'video/mp4',
  'video/webm',
]);

function matchesMagicBytes(buf, mime) {
  if (buf.length < 4) return false;
  if (mime === 'image/png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === 'image/webp') return buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
  if (mime === 'application/pdf') return buf.slice(0, 4).toString('ascii') === '%PDF';
  if (mime === PPTX_MIME) return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  if (mime === 'audio/wav') return buf.slice(0, 4).toString('ascii') === 'RIFF';
  if (mime === 'audio/ogg') return buf.slice(0, 4).toString('ascii') === 'OggS';
  if (mime === 'audio/webm' || mime === 'video/webm') return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  if (mime === 'video/mp4') return buf.slice(4, 8).toString('ascii') === 'ftyp';
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') {
    return buf.slice(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
  }
  return false;
}

function decodeXmlEntities(str) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  // One pass, so "&amp;lt;" stays the text "&lt;"; an impossible code point is left as written.
  return str.replace(/&(?:(amp|lt|gt|quot|apos)|#(\d+)|#x([0-9a-f]+));/gi, (whole, name, dec, hex) => {
    if (name) return named[name.toLowerCase()];
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/**
 * Hardened zero-dependency PPTX slide text extractor using ZIP central directory.
 * Reads ppt/slides/slideN.xml safely with strict decompressed size bounds (ZIP-bomb safe).
 */
export function extractPptxText(buf) {
  // Locate End of Central Directory (PK\x05\x06) scanning backwards from the end
  let eocdOffset = -1;
  const minScan = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minScan; i--) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new AppError(400, 'INVALID_PPTX', 'Could not read slide deck archive (missing ZIP directory).');
  }

  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  let pos = cdOffset;
  let totalDecompressed = 0;
  const slides = [];

  for (let i = 0; i < cdCount && pos + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    const match = /^ppt\/slides\/slide(\d+)\.xml$/i.exec(name);
    if (!match) continue;
    if (slides.length >= MAX_PPTX_SLIDES) break;
    if (uncompSize > MAX_PPTX_ENTRY_BYTES || totalDecompressed + uncompSize > MAX_PPTX_TOTAL_BYTES) {
      throw new AppError(413, 'PPTX_TOO_LARGE', 'Slide deck XML exceeds safe decompression limits.');
    }

    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) continue;
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > buf.length) continue;

    const slice = buf.subarray(dataStart, dataEnd);
    let xmlBuf;
    if (method === 0) {
      xmlBuf = slice;
    } else if (method === 8) {
      try {
        xmlBuf = zlib.inflateRawSync(slice, { maxOutputLength: MAX_PPTX_ENTRY_BYTES });
      } catch (err) {
        if (err?.code === 'ERR_BUFFER_TOO_LARGE') throw new AppError(413, 'PPTX_TOO_LARGE', 'Slide deck XML exceeds safe decompression limits.');
        throw new AppError(400, 'INVALID_PPTX', 'This slide deck is damaged and could not be read.');
      }
    } else {
      continue;
    }

    totalDecompressed += xmlBuf.length;
    if (totalDecompressed > MAX_PPTX_TOTAL_BYTES) {
      throw new AppError(413, 'PPTX_TOO_LARGE', 'Slide deck content exceeds safe size limits.');
    }

    const xml = xmlBuf.toString('utf8');
    const paragraphs = [];
    const pMatches = xml.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) || [xml];
    for (const pXml of pMatches) {
      const runs = [...pXml.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXmlEntities(m[1]));
      const line = runs.join('').trim();
      if (line) paragraphs.push(line);
    }

    if (paragraphs.length > 0) {
      slides.push({ num: Number(match[1]), text: paragraphs.join('\n') });
    }
  }

  slides.sort((a, b) => a.num - b.num);
  return slides.map((s) => `Slide ${s.num}:\n${s.text}`).join('\n\n');
}

const ExtractSchema = z.object({
  extractedText: aiString(20000),
  visualNotes: aiString(2000),
});

export async function extractMedia({ mimeType, dataBase64, filename = 'upload', provider }) {
  const mime = String(mimeType || '').toLowerCase().trim();
  if (!ALLOWED_MIME.has(mime)) {
    throw new AppError(400, 'UNSUPPORTED_MEDIA_TYPE', `Unsupported file type "${mime || 'unknown'}". Allowed: PNG, JPEG, WEBP, PDF, PPTX, MP3, WAV, OGG, MP4, WEBM.`);
  }
  if (!dataBase64 || typeof dataBase64 !== 'string') {
    throw new AppError(400, 'MISSING_FILE_DATA', 'File data (base64) is required.');
  }

  const cleanB64 = dataBase64.replace(/^data:[^;]+;base64,/, '').trim();
  const buf = Buffer.from(cleanB64, 'base64');
  if (buf.length === 0) {
    throw new AppError(400, 'EMPTY_FILE', 'Uploaded file is empty.');
  }
  if (buf.length > MAX_BYTES) {
    throw new AppError(413, 'FILE_TOO_LARGE', 'Media files must be 3 MB or smaller.');
  }
  if (!matchesMagicBytes(buf, mime)) {
    throw new AppError(400, 'INVALID_FILE_SIGNATURE', `File contents do not match declared type ${mime}.`);
  }

  // PPTX slide decks extract deterministically via XML without needing an AI call
  if (mime === PPTX_MIME) {
    const extractedText = extractPptxText(buf);
    return {
      filename: String(filename).slice(0, 80),
      mimeType: mime,
      extractedText: extractedText.trim(),
      visualNotes: extractedText ? 'Extracted slide text directly from PPTX XML.' : 'No text runs found in slides.',
      model: 'pptx-xml-parser',
    };
  }

  if (!provider) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'Extracting text from images, PDFs, audio, or video requires a configured AI key (GEMINI_API_KEY).');
  }

  const res = await provider.generateJson({
    systemPrompt: `Transcribe or extract every client requirement verbatim from the attached file.
Keep any visual descriptions separate in "visualNotes" so they are never confused with the client's spoken/written words.
Return ONLY valid JSON: { "extractedText": string, "visualNotes": string }`,
    userPrompt: `Extract verbatim client text from "${String(filename).slice(0, 80)}".`,
    inlineData: { mimeType: mime, data: cleanB64 },
  });

  const parsed = parseAiJson(ExtractSchema, res.text);
  return {
    filename: String(filename).slice(0, 80),
    mimeType: mime,
    extractedText: parsed.extractedText.trim(),
    visualNotes: parsed.visualNotes.trim(),
    model: res.model || provider.model,
  };
}
