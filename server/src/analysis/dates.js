/**
 * Indian festival & relative date resolver (2026-2027 DoPT holiday dates).
 * Turns phrases like "before Diwali", "Diwali ke 10 din pehle", or "month end"
 * into a suggested ISO date and a confirmation question — never auto-confirmed.
 */

export const INDIAN_HOLIDAYS = {
  republic_day: { name: 'Republic Day', dates: ['2026-01-26', '2027-01-26'], re: /\brepublic\s+day\b/i },
  holi: { name: 'Holi', dates: ['2026-03-04', '2027-03-22'], re: /\bholi\b|होली/iu },
  eid_ul_fitr: { name: 'Eid-ul-Fitr', dates: ['2026-03-21', '2027-03-10'], re: /\beid(?:\s*-?\s*ul\s*-?\s*fitr)?\b|ईद/iu },
  independence_day: { name: 'Independence Day', dates: ['2026-08-15', '2027-08-15'], re: /\bindependence\s+day\b/i },
  raksha_bandhan: { name: 'Raksha Bandhan', dates: ['2026-08-28', '2027-08-17'], re: /\b(?:rakhi|raksha\s+bandhan)\b|राखी/iu },
  ganesh_chaturthi: { name: 'Ganesh Chaturthi', dates: ['2026-09-14', '2027-09-04'], re: /\bganesh\s+chaturthi\b|गणेश चतुर्थी/iu },
  dussehra: { name: 'Dussehra', dates: ['2026-10-20', '2027-10-10'], re: /\b(?:dussehra|dashera|vijayadashami)\b|दशहरा/iu },
  diwali: { name: 'Diwali', dates: ['2026-11-08', '2027-10-29'], re: /\b(?:diwali|deepavali)\b|दिवाली/iu },
  christmas: { name: 'Christmas', dates: ['2026-12-25', '2027-12-25'], re: /\b(?:christmas|xmas)\b/i },
  new_year: { name: 'New Year', dates: ['2027-01-01', '2028-01-01'], re: /\bnew\s+year(?:'s)?\b/i },
};

function addDaysIso(isoDate, delta) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function fmtReadable(isoDate) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function nextHolidayDate(dates, todayIso) {
  return dates.find((d) => d >= todayIso) || dates[dates.length - 1];
}

export function findDateHints(text, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const input = String(text || '');
  const hints = [];
  const seen = new Set();

  // 1. Indian festivals with optional Hinglish/English offsets ("before Diwali", "Diwali ke 10 din pehle")
  for (const [key, info] of Object.entries(INDIAN_HOLIDAYS)) {
    const m = info.re.exec(input);
    if (!m) continue;
    const festivalDate = nextHolidayDate(info.dates, today);
    const windowStart = Math.max(0, m.index - 24);
    const windowEnd = Math.min(input.length, m.index + m[0].length + 28);
    const ctx = input.slice(windowStart, windowEnd);

    let offsetDays = 0;
    let relation = 'around';
    let quote = m[0];

    const hinglishBefore = new RegExp(`(${info.re.source})\\s*(?:ke|se)?\\s*(\\d{1,3})\\s*(?:din|days?)\\s*(?:pehle|before)`, 'iu').exec(ctx);
    const engBeforeDays = new RegExp(`(?<!\\d)(\\d{1,3})\\s*(?:days?|din)\\s*(?:before|pehle)\\s*(?:of\\s+)?(${info.re.source})`, 'iu').exec(ctx);
    const beforeMatch = new RegExp(`(?:before|by)\\s+(${info.re.source})|(${info.re.source})\\s+se\\s+pehle`, 'iu').exec(ctx);
    const afterMatch = new RegExp(`(?:after)\\s+(${info.re.source})|(${info.re.source})\\s+ke\\s+baad`, 'iu').exec(ctx);

    if (hinglishBefore) {
      offsetDays = -Number(hinglishBefore[2]);
      relation = `${hinglishBefore[2]} days before`;
      quote = hinglishBefore[0];
    } else if (engBeforeDays) {
      offsetDays = -Number(engBeforeDays[1]);
      relation = `${engBeforeDays[1]} days before`;
      quote = engBeforeDays[0];
    } else if (beforeMatch) {
      offsetDays = -1;
      relation = 'before';
      quote = beforeMatch[0];
    } else if (afterMatch) {
      offsetDays = 1;
      relation = 'after';
      quote = afterMatch[0];
    }

    const suggestedDate = addDaysIso(festivalDate, offsetDays);
    const exactIdx = input.indexOf(quote);
    const start = exactIdx >= 0 ? exactIdx : m.index;
    const end = start + quote.length;

    seen.add(key);
    hints.push({
      id: `date_${key}`,
      quote,
      spans: [{ start, end }],
      suggestedDate,
      readableDate: fmtReadable(suggestedDate),
      explanation: `${info.name} falls on ${fmtReadable(festivalDate)} (central holiday calendar). Interpreting "${quote}" (${relation}) suggests ${fmtReadable(suggestedDate)}.`,
      question: `To lock the schedule, should we set the exact deadline to ${fmtReadable(suggestedDate)}?`,
    });
  }

  // 2. Relative phrases ("month end", "end of month", "within N days/weeks")
  const monthEnd = /\b(?:month\s+end|end\s+of\s+(?:this\s+|the\s+)?month|mahine\s+ke\s+end)\b/i.exec(input);
  if (monthEnd && !seen.has('month_end')) {
    const d = new Date(`${today}T00:00:00Z`);
    const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    hints.push({
      id: 'date_month_end',
      quote: monthEnd[0],
      spans: [{ start: monthEnd.index, end: monthEnd.index + monthEnd[0].length }],
      suggestedDate: lastDay,
      readableDate: fmtReadable(lastDay),
      explanation: `End of the current month is ${fmtReadable(lastDay)}.`,
      question: `Does "${monthEnd[0]}" mean final delivery on ${fmtReadable(lastDay)}?`,
    });
  }

  const withinMatch = /\b(?:within|in)\s+(\d{1,3})\s+(days?|weeks?|din|hafte)\b/i.exec(input);
  if (withinMatch) {
    const count = Number(withinMatch[1]);
    const isWeeks = /week|haft/i.test(withinMatch[2]);
    const suggestedDate = addDaysIso(today, count * (isWeeks ? 7 : 1));
    hints.push({
      id: 'date_within',
      quote: withinMatch[0],
      spans: [{ start: withinMatch.index, end: withinMatch.index + withinMatch[0].length }],
      suggestedDate,
      readableDate: fmtReadable(suggestedDate),
      explanation: `Counting ${withinMatch[0]} from ${fmtReadable(today)} lands on ${fmtReadable(suggestedDate)}.`,
      question: `Should we lock ${fmtReadable(suggestedDate)} as the exact target date (assuming kickoff today)?`,
    });
  }

  return hints.sort((a, b) => a.spans[0].start - b.spans[0].start);
}
