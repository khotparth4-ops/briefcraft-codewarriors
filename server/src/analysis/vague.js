/**
 * Deterministic vague-word guard covering English, Hindi, and Hinglish client phrases.
 * Every match records exact character offsets in the client's original text.
 */

const VAGUE_RULES = [
  { id: 'vague_modern', re: /\b(?:modern|sleek|trendy|fresh|cutting[- ]edge|next[- ]gen)\b/gi, category: 'design', label: 'Design style is subjective', question: 'What does "modern" look like to you? Please share 2–3 reference links or screenshots.' },
  { id: 'vague_professional', re: /\b(?:professional|premium|nice|world[- ]class|high[- ]end|luxury|polished)\b/gi, category: 'design', label: 'Quality bar needs examples', question: 'Which reference sites or brands match the level of polish you picture?' },
  { id: 'vague_simple', re: /\b(?:bas\s+simple|simple|clean|minimal|basic|easy to use|user[- ]friendly)\b/gi, category: 'design', label: 'Scope of "simple" is unspecified', question: 'Which exact features are must-have for v1 and what should stay out?' },
  { id: 'vague_fast', re: /\b(?:quickly|quick|asap|soon|urgent(?:ly)?|fast|right away|at the earliest)\b/gi, category: 'timeline', label: 'Deadline is vague', question: 'What exact calendar date do you need this delivered by?' },
  { id: 'vague_hinglish_fast', re: /\b(?:jaldi|turant|fatafat|abhi)\b|जल्दी/giu, category: 'timeline', label: 'Hinglish urgency without a date', question: 'Exact kis date tak ready chahiye? (What exact date do you need this by?)' },
  { id: 'vague_hinglish_nice', re: /\b(?:achh?a\s+sa|acch?a\s+sa|thoda|badhiya|sunder|badiya|mast|kuch\s+achh?a)\b|अच्छा सा|बढ़िया/giu, category: 'design', label: 'Hinglish style phrase needs examples', question: '2–3 reference examples ya screenshots bhej dijiye taaki style pakka ho sake.' },
  { id: 'vague_brand_like', re: /\b(?:like\s+(?:nike|apple|airbnb|uber|zomato|swiggy|amazon|netflix|stripe)|similar to\s+[A-Z][a-zA-Z0-9]+)\b/gi, category: 'design', label: 'Reference brand is ambiguous', question: 'Specifically what from that reference do you want — layout, colors, or a specific feature?' },
  { id: 'vague_etc', re: /\b(?:etc\.?|and so on|and more|all standard features|everything needed|whatever is needed)\b/gi, category: 'deliverable', label: 'Open-ended scope list', question: 'Please list every exact feature included in v1 so nothing is assumed.' },
  { id: 'vague_reasonable', re: /\b(?:reasonable|affordable|budget[- ]friendly|cheap|nominal|not too expensive)\b/gi, category: 'budget', label: 'Budget phrase has no figure', question: 'What exact budget amount or range do you have in mind?' },
];

export function findVagueTerms(text) {
  const input = String(text || '');
  const hits = [];
  const occupied = [];
  const overlaps = (s, e) => occupied.some(([a, b]) => s < b && a < e);

  for (const rule of VAGUE_RULES) {
    for (const m of input.matchAll(rule.re)) {
      const quote = m[0].trim();
      if (!quote) continue;
      const start = m.index + m[0].indexOf(quote);
      const end = start + quote.length;
      if (overlaps(start, end)) continue;
      occupied.push([start, end]);
      hits.push({
        id: rule.id,
        quote,
        spans: [{ start, end }],
        category: rule.category,
        label: rule.label,
        question: rule.question,
      });
    }
  }

  return hits.sort((a, b) => a.spans[0].start - b.spans[0].start);
}
