/**
 * Deterministic verbatim quote verifier ("No quote, no confirmation").
 * Maps every AI-claimed quote back to exact character offsets in the client's original text.
 */

function normalizeChar(ch) {
  if (ch === '“' || ch === '”') return '"';
  if (ch === '‘' || ch === '’') return "'";
  if (ch === '–' || ch === '—') return '-';
  return ch.toLowerCase();
}

/** Builds a normalized string plus a map from each normalized index back to its original character offset. */
function buildNormalizedIndex(text) {
  let norm = '';
  const map = [];
  let prevSpace = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (!prevSpace && norm.length > 0) {
        norm += ' ';
        map.push(i);
        prevSpace = true;
      }
      continue;
    }
    prevSpace = false;
    norm += normalizeChar(ch);
    map.push(i);
  }
  return { norm: norm.trimEnd(), map };
}

function cleanQuote(raw) {
  return String(raw || '')
    .trim()
    .replace(/^[“"'‘`]+|[”"'’`]+$/g, '')
    .replace(/[.!,;:]+$/g, '')
    .trim();
}

function findSingleFragment(haystackNorm, map, originalText, fragment, fromNormIdx = 0) {
  const { norm: needle } = buildNormalizedIndex(fragment);
  if (needle.length < 2) return null;

  let pos = haystackNorm.indexOf(needle, fromNormIdx);
  while (pos !== -1) {
    const startOk = pos === 0 || !/[a-z0-9]/i.test(haystackNorm[pos - 1]) || !/[a-z0-9]/i.test(needle[0]);
    const endPos = pos + needle.length;
    const endOk = endPos >= haystackNorm.length || !/[a-z0-9]/i.test(haystackNorm[endPos]) || !/[a-z0-9]/i.test(needle[needle.length - 1]);
    if (startOk && endOk) {
      const origStart = map[pos];
      const origEnd = map[endPos - 1] + 1;
      return {
        normEnd: endPos,
        span: { start: origStart, end: origEnd },
        matchedText: originalText.slice(origStart, origEnd),
      };
    }
    pos = haystackNorm.indexOf(needle, pos + 1);
  }
  return null;
}

export function locateQuote(originalText, rawQuote) {
  const cleaned = cleanQuote(rawQuote);
  if (cleaned.length < 2) return { found: false, quote: String(rawQuote || ''), spans: [] };

  const { norm: hayNorm, map } = buildNormalizedIndex(originalText);

  // Support ellipsis-stitched fragments ("Build a website ... before Diwali") in strict order.
  if (/\s*(?:\.\.\.|…)\s*/.test(cleaned)) {
    const parts = cleaned.split(/\s*(?:\.\.\.|…)\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length < 2) return { found: false, quote: cleaned, spans: [] };
    const spans = [];
    let cursor = 0;
    for (const part of parts) {
      const hit = findSingleFragment(hayNorm, map, originalText, part, cursor);
      if (!hit) return { found: false, quote: cleaned, spans: [] };
      spans.push(hit.span);
      cursor = hit.normEnd;
    }
    return {
      found: true,
      quote: spans.map((s) => originalText.slice(s.start, s.end)).join(' ... '),
      spans,
    };
  }

  const hit = findSingleFragment(hayNorm, map, originalText, cleaned, 0);
  if (!hit) return { found: false, quote: cleaned, spans: [] };

  return {
    found: true,
    quote: hit.matchedText,
    spans: [hit.span],
  };
}

export function verifyEvidence(originalText, quotes = []) {
  const verified = [];
  const rejected = [];

  for (const raw of quotes) {
    const q = typeof raw === 'string' ? raw : raw?.quote;
    if (!q || !String(q).trim()) continue;
    const res = locateQuote(originalText, q);
    if (res.found) verified.push(res);
    else rejected.push(String(q).trim());
  }

  return { verified, rejected };
}
