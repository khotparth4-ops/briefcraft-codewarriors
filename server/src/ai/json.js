import { z } from 'zod';
import { AppError } from '../errors.js';

/**
 * Forgiving readers for AI output. One long title or one null must never throw away a whole review:
 * text is trimmed to size, unknown labels fall back, and only the broken list items are dropped.
 * Nothing here can confirm a point; quotes are still checked word for word afterwards.
 */
export const aiString = (max, fallback = '') => z.preprocess(
  (v) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : fallback),
  z.string(),
);

export const aiEnum = (values, fallback) => z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
  z.enum(values).catch(fallback),
);

export const aiStrings = (max = 1000) => z.preprocess(
  (v) => (Array.isArray(v) ? v : typeof v === 'string' ? [v] : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => x.slice(0, max)),
  z.array(z.string()),
);

export const aiList = (item) => z.preprocess(
  (v) => (Array.isArray(v) ? v : []).flatMap((x) => {
    const r = item.safeParse(x);
    return r.success ? [r.data] : [];
  }),
  z.array(z.any()),
);

export function parseJsonStrict(raw) {
  return JSON.parse(String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim());
}

/** For single-call features: unreadable AI output becomes a clear, retryable error instead of a crash. */
export function parseAiJson(schema, raw) {
  try {
    return schema.parse(parseJsonStrict(raw));
  } catch {
    throw new AppError(502, 'AI_BAD_OUTPUT', 'The AI sent back an answer that could not be read. Please try again.', { retryable: true });
  }
}

/** Baseline points arrive from the browser, so they are checked and trimmed before use. */
export function cleanBaseline(baseline) {
  return (Array.isArray(baseline?.requirements) ? baseline.requirements : [])
    .filter((r) => r && typeof r === 'object' && typeof r.title === 'string' && r.title.trim())
    .slice(0, 150)
    .map((r) => ({
      id: String(r.id ?? '').slice(0, 40),
      status: String(r.status ?? '').slice(0, 20),
      title: r.title.slice(0, 200),
      detail: typeof r.detail === 'string' ? r.detail.slice(0, 500) : '',
    }));
}
