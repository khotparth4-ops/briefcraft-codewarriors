/**
 * Terms Guard: detects risky commercial/scope clauses verbatim and suggests
 * calm, professional replies the user can copy and send to the client.
 */

const RISK_RULES = [
  {
    id: 'unlimited_revisions',
    re: /\b(?:unlimited\s+(?:revisions?|changes?|edits?|modifications?)|revise\s+until\s+(?:happy|satisfied|perfect)|changes?\s+till\s+we\s+like)\b/gi,
    label: 'Unlimited revisions',
    why: 'Open-ended revisions can turn a fixed-price project into weeks of unpaid rework.',
    suggestedReply: 'To keep the schedule on track, this quote includes 2 structured revision rounds. Additional rounds can be billed at an agreed rate.',
  },
  {
    id: 'payment_after_launch',
    re: /\b(?:pay(?:ment)?\s+(?:only\s+)?after\s+(?:launch|delivery|completion|approval|it'?s?\s+live)|full\s+payment\s+(?:at\s+the\s+end|on\s+delivery|after\s+delivery)|baad\s+mein\s+payment|payment\s+delivery\s+pe)\b/gi,
    label: 'Full payment only at the end',
    why: 'Delivering 100% of the work before any payment puts all financial risk on the builder.',
    suggestedReply: 'Our standard schedule is 40% advance to kick off, 30% on mid-point preview, and 30% before final handover/launch.',
  },
  {
    id: 'exposure_unpaid',
    re: /\b(?:for\s+exposure|great\s+for\s+(?:your\s+)?portfolio|no\s+budget\s+(?:right\s+now|currently)|unpaid\s+trial|free\s+sample\s+first|profit\s+share\s+only)\b/gi,
    label: 'Unpaid / exposure-only work',
    why: 'Promises of future exposure or revenue rarely cover real production costs.',
    suggestedReply: 'I only take on paid engagements. If you want to start small, we can scope a paid discovery or single-page milestone first.',
  },
  {
    id: 'price_later',
    re: /\b(?:(?:rate|price|budget|paisa|paise)\s+baad\s+(?:mein|me)|price\s+(?:later|afterwards)|decide\s+(?:the\s+)?(?:price|budget|rate)\s+later|we'?ll\s+figure\s+out\s+payment\s+later)\b/gi,
    label: 'Price deferred until later',
    why: 'Starting work without an agreed fee almost always leads to disputes at handover.',
    suggestedReply: 'Happy to move quickly — let us lock the exact fee and advance in writing before work begins.',
  },
  {
    id: 'rush_no_buffer',
    re: /\b(?:need\s+it\s+(?:tonight|by\s+tomorrow|in\s+24\s+hours)|kal\s+subah\s+tak|aaj\s+raat\s+tak|same[- ]day\s+delivery)\b/gi,
    label: 'Extreme rush turnaround',
    why: 'Same-day or overnight turnarounds leave no room for QA or client review.',
    suggestedReply: 'Standard delivery takes [X] days. For an expedited turnaround, a rush fee applies and scope must be locked today.',
  },
];

export function findRiskFlags(text) {
  const input = String(text || '');
  const flags = [];
  const seen = new Set();

  for (const rule of RISK_RULES) {
    for (const m of input.matchAll(rule.re)) {
      if (seen.has(rule.id)) break;
      const quote = m[0].trim();
      const start = m.index + m[0].indexOf(quote);
      const end = start + quote.length;
      seen.add(rule.id);
      flags.push({
        id: rule.id,
        label: rule.label,
        quote,
        spans: [{ start, end }],
        why: rule.why,
        suggestedReply: rule.suggestedReply,
      });
    }
  }

  return flags.sort((a, b) => a.spans[0].start - b.spans[0].start);
}
