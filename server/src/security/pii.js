/**
 * Personal data and secret masking applied before every AI call and restored before
 * quote verification. Budgets, dates, and ordinary numbers are left untouched.
 */

const EMAIL_RE = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const PHONE_RE = /(?<![\w.,/-])\+?\(?\d[\d \t\u00a0().-]{8,17}\d(?![\w/-]|,\d)/g;
const PAN_RE = /\b[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z]\b/g;
const GSTIN_RE = /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g;
const AADHAAR_RE = /(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)/g;
const UPI_RE = /\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi;
const CARD_RE = /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g;
const SECRET_RE = /\b(?:AIza[0-9A-Za-z_-]{35}|sk-(?:proj-|ant-)?[A-Za-z0-9_-]{24,}|gh[pousr]_[A-Za-z0-9]{36,}|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g;

const MONEY_BEFORE = /(?:₹|\$|€|£|\b(?:rs\.?|inr|usd|budget|price|cost|fees?|rate))\s*$/i;
const MONEY_AFTER = /^\s*(?:k\b|lakhs?|lacs?|crores?|rupees?|rs\b|inr|usd|dollars?|\/-)/i;

const VERHOEFF_D = [
  [0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],
  [5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0],
];
const VERHOEFF_P = [
  [0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],
  [9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8],
];

export function verhoeffValid(raw) {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length !== 12 || /^[01]/.test(digits)) return false;
  let c = 0;
  const rev = digits.split('').reverse().map(Number);
  for (let i = 0; i < rev.length; i++) c = VERHOEFF_D[c][VERHOEFF_P[i % 8][rev[i]]];
  return c === 0;
}

export function luhnValid(raw) {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (dbl) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

function looksLikeMoney(text, idx, match) {
  const range = /^(\d{3,7})\s*[-–]\s*(\d{3,7})$/.exec(match.trim());
  if (range && Number(range[2]) > Number(range[1]) && /00$/.test(range[1]) && /00$/.test(range[2])) return true;
  const before = text.slice(Math.max(0, idx - 16), idx);
  const after = text.slice(idx + match.length, idx + match.length + 12);
  return MONEY_BEFORE.test(before) || MONEY_AFTER.test(after);
}

export function findPii(text) {
  const input = String(text || '');
  const found = new Map();
  const counters = {};
  const occupied = [];

  const overlaps = (s, e) => occupied.some(([a, b]) => s < b && a < e);
  const add = (type, value, start) => {
    const end = start + value.length;
    if (overlaps(start, end)) return;
    occupied.push([start, end]);
    if (found.has(value)) return;
    counters[type] = (counters[type] || 0) + 1;
    found.set(value, { type, value, token: `${type}_${counters[type]}` });
  };

  for (const m of input.matchAll(SECRET_RE)) add('SECRET', m[0], m.index);
  for (const m of input.matchAll(UPI_RE)) add('UPI', m[0], m.index);
  for (const m of input.matchAll(EMAIL_RE)) add('EMAIL', m[0], m.index);
  for (const m of input.matchAll(GSTIN_RE)) add('GSTIN', m[0], m.index);
  for (const m of input.matchAll(PAN_RE)) add('PAN', m[0], m.index);
  for (const m of input.matchAll(AADHAAR_RE)) {
    if (verhoeffValid(m[0])) add('AADHAAR', m[0], m.index);
  }
  for (const m of input.matchAll(CARD_RE)) {
    const val = m[0].trim();
    if (luhnValid(val) && !looksLikeMoney(input, m.index, val)) add('CARD', val, m.index);
  }
  for (const m of input.matchAll(PHONE_RE)) {
    const val = m[0].trim();
    const digits = val.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) continue;
    if (looksLikeMoney(input, m.index, val)) continue;
    add('PHONE', val, m.index);
  }

  return [...found.values()];
}

export function maskText(text, pii) {
  let out = String(text || '');
  for (const item of [...pii].sort((a, b) => b.value.length - a.value.length)) {
    out = out.split(item.value).join(item.token);
  }
  return out;
}

export function unmaskDeep(value, pii) {
  if (!pii.length) return value;
  const ordered = [...pii].sort((a, b) => b.token.length - a.token.length);
  const restore = (s) => ordered.reduce(
    (acc, { value: v, token }) => acc.replace(new RegExp(`(?<![A-Za-z0-9_])${token}(?!\\d)`, 'g'), () => v),
    s,
  );
  const walk = (node) => {
    if (typeof node === 'string') return restore(node);
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object') {
      return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, walk(v)]));
    }
    return node;
  };
  return walk(value);
}

export function describeMasked(pii) {
  if (!pii.length) return null;
  const types = [...new Set(pii.map((p) => p.type.toLowerCase()))].join(', ');
  return `${pii.length} personal or secret value${pii.length === 1 ? ' was' : 's were'} masked before the AI call (${types}).`;
}
