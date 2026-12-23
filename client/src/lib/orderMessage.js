/**
 * A short order summary the customer can approve on WhatsApp. It repeats only the customer's own words for settled
 * points and lists the rest as questions, so approving it never agrees to something nobody said.
 */
export function orderMessage(result, questions = []) {
  const reqs = result?.analysis?.requirements || [];
  const hi = result?.shop?.language === 'hinglish';
  const agreed = reqs.filter((r) => r.status === 'confirmed')
    .map((r) => ({ title: r.title, words: r.answer || r.evidence?.[0]?.quote })).filter((r) => r.words);
  const open = questions.filter((q) => q.selected && q.relatedIds.some((id) => (
    reqs.some((r) => r.id === id && r.status !== 'confirmed') || (result.analysis.contradictions || []).some((c) => c.id === id)
  )));
  const lines = [hi ? 'Namaste! Aapka order ek baar check kar lijiye:' : 'Hello! Please check your order once:'];
  if (agreed.length) lines.push('', hi ? 'Aapne bataya:' : 'You told us:', ...agreed.map((r) => `✓ ${r.title}: “${r.words}”`));
  if (open.length) lines.push('', hi ? 'Ye batana baaki hai:' : 'We still need to know:', ...open.map((q, i) => `${i + 1}) ${q.text}`));
  lines.push('', open.length
    ? (hi ? 'Inka jawab mil jaaye to kaam shuru karte hain.' : 'We start as soon as we have these answers.')
    : (hi ? 'Sab sahi hai to “HAAN” likh dijiye.' : 'Reply “YES” if everything is right.'));
  return lines.join('\n');
}
