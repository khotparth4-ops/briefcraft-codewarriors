import { detectTrades, formatQuestion, requestLanguage, tradeDecisions, tradeTerms, UNDECIDED, undecidedMentions, unitIssues } from './trades.js';
import bakery from './data/bakery.json' with { type: 'json' };
import carpenter from './data/carpenter.json' with { type: 'json' };
import caterer from './data/caterer.json' with { type: 'json' };
import decorator from './data/decorator.json' with { type: 'json' };
import garage from './data/garage.json' with { type: 'json' };
import gifting from './data/gifting.json' with { type: 'json' };
import installer from './data/installer.json' with { type: 'json' };
import movers from './data/movers.json' with { type: 'json' };
import photographer from './data/photographer.json' with { type: 'json' };
import printing from './data/printing.json' with { type: 'json' };
import salon from './data/salon.json' with { type: 'json' };
import tailor from './data/tailor.json' with { type: 'json' };

export const TRADES = [bakery, carpenter, caterer, decorator, garage, gifting, installer, movers, photographer, printing, salon, tailor];

/** "A site for our bakery" is a website, not a cake order; "site pe aake measurement lo" is a visit, and "logo ke liye" means people. */
const DIGITAL = /(?<![\p{L}])(?:website|web ?site|webpage|web page|landing page|web ?app|mobile app|android app|ios app|app|application|software|e-?commerce|online store|shopify|wordpress|portal|dashboard|saas|crm|erp|pitch deck|portfolio site|admin panel|(?<!(?:on|at|event|building|construction|work)[ -])site(?!\s*(?:pe|par|per|visit|measurement|address|location|engineer|work))|logo(?!\s+(?:ke|ko|ka|ki|ne)(?![\p{L}])))(?![\p{L}])/iu;
/** Words that also appear in shop orders, so they only count when the trade is a weak guess. */
const MAYBE_DIGITAL = /(?<![\p{L}])(?:portfolio|engine|system|online|slides|ai)(?![\p{L}])/iu;
const WHY = {
  price: 'This changes the price of the order.',
  date: 'This changes when the order can be ready.',
  risk: 'Settling this now avoids a dispute later.',
  other: 'Needed to complete the order as the customer expects.',
};
const IMPACT = { 3: 'high', 2: 'medium', 1: 'low' };
const isDate = (d) => d.blocks === 'date' && /date|time|ready|delivery|when|back/i.test(d.label);
const categoryOf = (d) => (isDate(d) ? 'timeline' : /budget/i.test(d.label) ? 'budget' : /supplies|supply|who makes/i.test(d.label) ? 'client_responsibility' : 'deliverable');
const keyWords = (s) => (s.toLowerCase().match(/[\p{L}]{4,}/gu) || []).filter((w) => !/^(?:what|when|with|from|that|this|only|many|much|order)$/.test(w)).map((w) => w.replace(/s$/, ''));
const hits = (r, spans) => (r.evidence || []).some((e) => (e.spans || []).some((s) => spans.some((o) => s.start < o.end && o.start < s.end)));

/** The trades a message is clearly about. `requested` is the project type the user picked. */
export function shopTrades(text, requested = 'auto') {
  if (requested !== 'auto' && requested !== 'vendor') return [];
  if (requested === 'auto' && DIGITAL.test(text)) return [];
  const found = detectTrades(text, TRADES);
  if (requested === 'auto' && (found.ambiguous || (found.trades[0]?.confidence === 'low' && MAYBE_DIGITAL.test(text)))) return [];
  return found.trades.map((t) => TRADES.find((x) => x.id === t.id));
}

/** Risky order terms from the trade files, in the shape of the general terms guard. */
export function shopTerms(text, trades, already = []) {
  return tradeTerms(text, trades)
    .filter((t) => !already.some((f) => f.id === t.id || f.spans.some((s) => t.spans.some((o) => s.start < o.end && o.start < s.end))))
    .map(({ id, label, quote, spans, why, suggestedReply }) => ({ id, label, quote, spans, why, suggestedReply }));
}

/**
 * Adds what each trade must know before it can price an order: missing decisions, details left open ("design baad
 * mein") and quantities without a unit. Only open points are added, always with the client's exact words or none.
 */
export function addShopPoints(requirements, text, trades) {
  const lang = requestLanguage(text);
  const out = requirements.map((r) => ({ ...r }));
  for (const r of out) {
    if (r.status !== 'confirmed' || !(r.evidence || []).some((e) => UNDECIDED.test(e.quote))) continue;
    Object.assign(r, {
      status: 'unclear',
      clarificationNeeded: lang === 'hinglish' ? `“${r.evidence[0].quote}”: ye kab tak pakka hoga?` : `You wrote “${r.evidence[0].quote}”. When can we settle this?`,
      flags: [...(r.flags || []), 'Held as Unclear: mentioned, but not decided yet.'],
    });
  }
  const add = (r) => out.push({ id: `R${out.length + 1}`, evidence: [], ...r });
  const settledBy = (d) => out.find((r) => r.trade !== d.trade
    && ((isDate(d) && r.category === 'timeline') || keyWords(d.label).some((w) => keyWords(r.title).includes(w))));

  for (const trade of trades) {
    const { mentioned, open } = tradeDecisions(text, trade);
    const flag = `Added by the ${trade.name.toLowerCase()} checks.`;
    for (const d of open) {
      if (settledBy(d)) continue;
      add({
        trade: trade.id, category: categoryOf(d), status: 'missing', title: d.label,
        detail: `The message does not say: ${d.label.toLowerCase()}.`,
        clarificationNeeded: formatQuestion(d, lang), impact: IMPACT[d.weight], whyItMatters: WHY[d.blocks], flags: [flag],
      });
    }
    for (const m of undecidedMentions(text, mentioned, trade)) {
      const d = trade.must_ask.find((x) => x.id === m.id);
      const question = formatQuestion(d, lang);
      const same = out.filter((r) => hits(r, m.spans));
      if (same.some((r) => r.status !== 'confirmed')) continue;
      // The client raised this but left it open, so a Confirmed point about the same detail is held back too.
      const held = same.find((r) => keyWords(d.label).some((w) => keyWords(r.title).includes(w)));
      if (held) {
        Object.assign(held, { status: 'unclear', clarificationNeeded: question, flags: [...(held.flags || []), 'Held as Unclear: mentioned, but not decided yet.'] });
        continue;
      }
      add({
        trade: trade.id, category: categoryOf(d), status: 'unclear', title: `${d.label}: not decided yet`,
        detail: 'The message mentions this but leaves it open.',
        evidence: [{ found: true, quote: m.quote, spans: m.spans }],
        clarificationNeeded: question, impact: IMPACT[d.weight], whyItMatters: WHY[d.blocks], flags: [flag],
      });
    }
  }

  for (const u of unitIssues(text, trades)) {
    const ask = {
      no_number: [`Exactly how many ${u.unitName}? You wrote “${u.quote}”.`, `“${u.quote}”: exact kitne ${u.unitName}?`],
      no_unit: [`In “${u.quote}”, is the number a count or a size, and in which unit?`, `“${u.quote}” mein number kya hai: kitne piece, ya size? Kis unit mein?`],
      range: [`“${u.quote}” is a range. What exact quantity should we plan for?`, `“${u.quote}”: exact kitna lena hai?`],
    }[u.kind][lang === 'hinglish' ? 1 : 0];
    const settled = out.find((r) => r.status === 'confirmed' && hits(r, u.spans));
    if (settled) {
      Object.assign(settled, { status: 'unclear', clarificationNeeded: ask, flags: [...(settled.flags || []), 'Held as Unclear: the quantity is not exact.'] });
      continue;
    }
    if (out.some((r) => r.unit && hits(r, u.spans))) continue;
    add({
      unit: u.kind, category: 'deliverable', status: 'unclear',
      title: { no_number: `How many ${u.unitName}`, no_unit: `“${u.quote}” has no unit`, range: `“${u.quote}” is a range` }[u.kind],
      detail: 'The exact quantity is not settled. BriefCraft does not convert or guess it.',
      evidence: [{ found: true, quote: u.quote, spans: u.spans }],
      clarificationNeeded: ask, impact: 'high', whyItMatters: WHY.price, flags: ['Added by the unit check.'],
    });
  }
  return out;
}

/** For the basic score: which must-know details the message at least mentions and settles. */
export function shopCoverage(text, trades) {
  return trades.flatMap((trade) => {
    const { mentioned, open } = tradeDecisions(text, trade);
    const loose = new Set(undecidedMentions(text, mentioned, trade).map((m) => m.id));
    return [
      ...mentioned.map((m) => ({ label: m.label, weight: trade.must_ask.find((d) => d.id === m.id).weight / 3, value: loose.has(m.id) ? 0.5 : 1 })),
      ...open.map((d) => ({ label: d.label, weight: d.weight / 3, value: 0 })),
    ];
  });
}

export { requestLanguage };
