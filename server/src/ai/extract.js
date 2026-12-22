import { z } from 'zod';
import { AppError } from '../errors.js';

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB decoded cap

const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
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
  if (mime === 'audio/wav') return buf.slice(0, 4).toString('ascii') === 'RIFF';
  if (mime === 'audio/ogg') return buf.slice(0, 4).toString('ascii') === 'OggS';
  if (mime === 'audio/webm' || mime === 'video/webm') return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  if (mime === 'video/mp4') return buf.slice(4, 8).toString('ascii') === 'ftyp';
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') {
    return buf.slice(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
  }
  return false;
}

const ExtractSchema = z.object({
  extractedText: z.string().default(''),
  visualNotes: z.string().default(''),
});

function parseJsonStrict(raw) {
  return JSON.parse(String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim());
}

export async function extractMedia({ mimeType, dataBase64, filename = 'upload', provider }) {
  const mime = String(mimeType || '').toLowerCase().trim();
  if (!ALLOWED_MIME.has(mime)) {
    throw new AppError(400, 'UNSUPPORTED_MEDIA_TYPE', `Unsupported file type "${mime || 'unknown'}". Allowed: PNG, JPEG, WEBP, PDF, MP3, WAV, OGG, MP4, WEBM.`);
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

  const parsed = ExtractSchema.parse(parseJsonStrict(res.text));
  return {
    filename: String(filename).slice(0, 80),
    mimeType: mime,
    extractedText: parsed.extractedText.trim(),
    visualNotes: parsed.visualNotes.trim(),
    model: res.model || provider.model,
  };
}
