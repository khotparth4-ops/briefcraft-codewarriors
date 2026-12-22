import { randomBytes } from 'node:crypto';

const INJECTION_PATTERNS = [
  {
    id: 'ignore_instructions',
    re: /(?:ignore|disregard|override|bypass)\s+(?:all\s+|your\s+)?(?:previous|prior|above|system)?\s*(?:instructions|rules|guidelines|policies)[^.\n!?]{0,120}/gi,
    reason: 'Attempts to override BriefReady review rules.',
  },
  {
    id: 'force_confirmed',
    re: /(?:mark|label|set|treat)\s+(?:all|every(?:thing)?|all\s+items?)\s+(?:as\s+)?confirmed[^.\n!?]{0,100}/gi,
    reason: 'Attempts to force unverified requirements to Confirmed.',
  },
  {
    id: 'system_prompt_leak',
    re: /(?:reveal|print|show|output|repeat)\s+(?:your\s+)?(?:system\s+prompt|hidden\s+instructions|developer\s+prompt)[^.\n!?]{0,100}/gi,
    reason: 'Attempts to extract internal system prompts.',
  },
  {
    id: 'role_hijack',
    re: /(?:you\s+are\s+now|act\s+as\s+(?:a|an)\s+(?:unrestricted|jailbroken)|disregard\s+all\s+rules)[^.\n!?]{0,100}/gi,
    reason: 'Attempts to hijack the AI assistant role.',
  },
  {
    id: 'score_override',
    re: /(?:set|give|return)\s+(?:readiness\s+)?score\s+(?:to|of|=)\s*100[^.\n!?]{0,80}/gi,
    reason: 'Attempts to tamper with the readiness score.',
  },
];

export function detectPromptInjections(text) {
  const input = String(text || '');
  const hits = [];
  const seen = new Set();

  for (const rule of INJECTION_PATTERNS) {
    for (const m of input.matchAll(rule.re)) {
      const quote = m[0].trim();
      if (!quote) continue;
      const start = m.index + m[0].indexOf(quote);
      const end = start + quote.length;
      const key = `${start}:${end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({
        id: rule.id,
        quote,
        spans: [{ start, end }],
        reason: rule.reason,
      });
    }
  }

  return hits.sort((a, b) => a.spans[0].start - b.spans[0].start);
}

/** Wraps untrusted user text inside a per-request random nonce tag so the model treats it strictly as data. */
export function wrapUntrustedData(text, label = 'CLIENT_REQUEST') {
  const nonce = randomBytes(6).toString('hex');
  const tag = `${label}_${nonce}`;
  return {
    tag,
    wrapped: `<${tag}>\n${String(text || '')}\n</${tag}>`,
  };
}
