/**
 * 0ms Client-Side Live Pre-Flight Risk Radar (Concept C USP).
 * Scans keystrokes instantaneously in-browser before the user submits,
 * surfacing vague wording, commercial risk clauses, festival dates, PII, and count conflicts.
 */

const VAGUE_RE = /\b(?:modern|sleek|trendy|fresh|professional|premium|nice|bas\s+simple|simple|clean|minimal|user[- ]friendly|quickly|quick|asap|soon|urgent(?:ly)?|fast|jaldi|turant|fatafat|achh?a\s+sa|acch?a\s+sa|thoda|badhiya|reasonable|affordable|cheap|etc\.?|like\s+(?:apple|nike|airbnb|uber|zomato|swiggy|stripe|netflix))\b|जल्दी|अच्छा सा/giu;

const RISK_RE = /\b(?:unlimited\s+(?:revisions?|changes?|edits?)|revise\s+until\s+(?:happy|satisfied|perfect)|pay(?:ment)?\s+(?:only\s+)?after\s+(?:launch|delivery|completion)|full\s+payment\s+(?:at\s+the\s+end|on\s+delivery|after\s+delivery)|baad\s+mein\s+payment|payment\s+delivery\s+pe|for\s+exposure|great\s+for\s+(?:your\s+)?portfolio|no\s+budget|unpaid\s+trial|rate\s+baad\s+mein|price\s+later|same[- ]day\s+delivery|need\s+it\s+(?:tonight|by\s+tomorrow))\b/gi;

const DATE_RE = /\b(?:diwali|deepavali|holi|eid(?:\s*-?\s*ul\s*-?\s*fitr)?|dussehra|dashera|ganesh\s+chaturthi|rakhi|raksha\s+bandhan|independence\s+day|republic\s+day|christmas|new\s+year|month\s+end|end\s+of\s+(?:this\s+|the\s+)?month|within\s+\d+\s+(?:days?|weeks?))\b|दिवाली|होली|ईद/giu;

const PII_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\+91[\s-]?\d{5}[\s-]?\d{5}|\b[6-9]\d{9}\b|\b[A-Z]{5}\d{4}[A-Z]\b|\b[\w.-]+@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|paytm|upi)\b/gi;

const COUNT_UNITS = ['pages?', 'screens?', 'days?', 'weeks?', 'reels?', 'videos?', 'concepts?', 'slides?'];

export function scanPreflight(text) {
  const input = String(text || '');
  if (input.trim().length < 8) {
    return { total: 0, vague: [], risks: [], dates: [], piiCount: 0, conflicts: [] };
  }

  const uniq = (re) => {
    const out = [];
    const seen = new Set();
    for (const m of input.matchAll(re)) {
      const val = m[0].trim();
      const key = val.toLowerCase();
      if (val && !seen.has(key)) {
        seen.add(key);
        out.push(val);
      }
    }
    return out;
  };

  const vague = uniq(VAGUE_RE);
  const risks = uniq(RISK_RE);
  const dates = uniq(DATE_RE);
  const piiCount = uniq(PII_RE).length;

  const conflicts = [];
  for (const unit of COUNT_UNITS) {
    const re = new RegExp(`\\b(\\d+)[\\s-]+(${unit})\\b`, 'gi');
    const hits = [...input.matchAll(re)].map((m) => ({ num: Number(m[1]), text: m[0] }));
    if (hits.length >= 2) {
      const diff = hits.find((h) => h.num !== hits[0].num);
      if (diff) conflicts.push(`${hits[0].text} vs ${diff.text}`);
    }
  }

  return {
    total: vague.length + risks.length + dates.length + conflicts.length + piiCount,
    vague,
    risks,
    dates,
    piiCount,
    conflicts,
  };
}
