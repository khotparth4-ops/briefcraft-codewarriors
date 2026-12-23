/**
 * Two different budgets in one message ("Budget Rs 40,000 ... actually our budget is Rs 60,000").
 * No imports: the browser runs the same rules while the user types.
 */
const UNIT = { k: 1e3, thousand: 1e3, hazaar: 1e3, hazar: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, crore: 1e7 };
const AMOUNT = /(?:(₹|\brs\.?|\binr)\s*)?(\d[\d,]*(?:\.\d+)?)(?:\s*(k|thousand|haza+r|lakhs?|lac|crore)\b)?(\s*(?:rupees|rs\b|\/-))?/gi;
const RANGE = /^\s*(?:-|–|to|se|and|ya|or)\s*(?=(?:₹|rs\.?|inr)?\s*\d)/i;
const ABOUT_BUDGET = /\b(?:budget|total (?:cost|price|amount)|overall cost)\b/i;
const CORRECTION = /\b(?:actually|instead|sorry|make it|i mean|nahi)\b/i;
const OTHER_MONEY = /\b(?:advance|token|deposit|per|each|every|month(?:ly)?|hosting|domain|ads?|marketing|fee|penalty|discount|installment|stretch|extend|go up to|worth|revenue|sales?|salary|orders?)\b/i;

export function findBudgetConflict(text) {
  const input = String(text || '');
  const found = [];
  let skipUntil = -1;
  for (const m of input.matchAll(AMOUNT)) {
    if (m.index < skipUntil || !(m[1] || m[3] || m[4])) continue;
    const start = m.index;
    let end = start + m[0].trimEnd().length;
    // "40,000 to 50,000" is one budget written as a range.
    const range = RANGE.exec(input.slice(end));
    if (range) {
      const rest = new RegExp(AMOUNT.source, 'iy');
      rest.lastIndex = end + range[0].length;
      const second = rest.exec(input);
      if (second) end = rest.lastIndex;
    }
    skipUntil = end;
    const clause = input.slice(Math.max(0, start - 60), start).split(/[.!?\n;]\s/).pop();
    const after = input.slice(end, end + 18).split(/[.!?\n;,]/)[0];
    if (OTHER_MONEY.test(clause.slice(-32)) || /^\s*(?:per|\/|each|every|a month|monthly|advance|discount)\b/i.test(after)) continue;
    if (!ABOUT_BUDGET.test(clause) && !(found.length && CORRECTION.test(clause)) && !/^\s*(?:ka |is (?:my|our|the) )?budget\b/i.test(after)) continue;
    const value = Number(m[2].replace(/,/g, '')) * (UNIT[(m[3] || '').toLowerCase()] || 1);
    if (value) found.push({ value, quote: input.slice(start, end), spans: [{ start, end }] });
  }
  const [a] = found;
  const b = found.find((x) => x.value !== a.value);
  return b ? { a, b } : null;
}
