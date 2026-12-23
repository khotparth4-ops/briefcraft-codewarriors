/**
 * Project Type Lenses (Auto-detect + 5 specialized domains).
 * Adds domain-specific missing-decision checks without ever confirming anything.
 */

import { shopTrades } from '../trades/index.js';

export const LENSES = [
  {
    id: 'auto',
    name: 'Auto-detect',
    shortName: 'Auto-detect',
    description: 'Let BriefCraft pick the project type from the request.',
    keywords: [],
    missingChecks: [],
  },
  {
    id: 'web_dev',
    name: 'Web & App Development',
    shortName: 'Web & app',
    description: 'Websites, landing pages, web apps, and mobile apps.',
    keywords: /\b(?:website|web ?site|web ?app|landing page|mobile app|e-?commerce|shopify|wordpress|login|dashboard|saas|portal|react|next\.?js|pages?|online store|booking)\b/i,
    missingChecks: [
      {
        id: 'pages',
        field: 'scope_size',
        category: 'page',
        title: 'Exact pages or screens',
        detect: /\b\d+[\s-]*(?:pages?|screens?|views?)\b|\b(?:home|about|contact|menu|pricing|checkout|login)\s+page/i,
        question: 'Which exact pages or screens need to be built for launch?',
        why: 'The number and complexity of pages drive the quote and schedule.',
        impact: 'high',
      },
      {
        id: 'content',
        field: 'responsibilities',
        category: 'client_responsibility',
        title: 'Content and asset ownership',
        detect: /\b(?:content|copy|text|photos?|images?|logo|branding)\s+(?:will be|is|are|provided|ready|supplied|we will|you will)\b|\b(?:i|we)\s+will\s+(?:provide|send|give)\s+(?:the\s+)?(?:content|copy|photos|images|text)|\bwill\s+(?:send|share|provide|give|supply)\b[^.?!]{0,40}\b(?:content|copy|text|photos?|images?)\b/i,
        question: 'Who is providing the text copy, photos, and brand assets — and when will they be ready?',
        why: 'Missing client content is the most common cause of launch delays.',
        impact: 'high',
      },
      {
        id: 'deadline',
        field: 'deadline',
        category: 'timeline',
        title: 'Target launch date',
        detect: /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|\d{1,2}\/\d{1,2}|\d+\s*(?:days?|weeks?|months?)|diwali|holi|christmas|dussehra|eid|monday|tuesday|wednesday|thursday|friday|saturday|sunday|month end|end of month)\b/i,
        question: 'What exact target date do you need this live by?',
        why: 'A clear date prevents scheduling conflicts and rush surprises.',
        impact: 'high',
      },
      {
        id: 'budget',
        field: 'budget',
        category: 'budget',
        title: 'Project budget',
        detect: /₹|\brs\.?\s*\d|\brupees?\b|\binr\b|\$\s*\d|\b\d+(?:\.\d+)?\s*(?:k|lakh|lakhs|lac|thousand)\b|\bbudget\b/i,
        question: 'What budget range are you working with for this project?',
        why: 'Budget determines the right technical approach and scope tier.',
        impact: 'high',
      },
      {
        id: 'acceptance',
        field: 'acceptance',
        category: 'acceptance',
        title: 'Definition of done & sign-off',
        detect: /\b(?:sign[- ]?off|acceptance|launch criteria|revision rounds?|revisions?|handoff|handover|testing)\b/i,
        question: 'What must be working for you to sign off as complete, and how many revision rounds are expected?',
        why: 'Clear sign-off criteria prevent endless revision loops.',
        impact: 'medium',
      },
    ],
  },
  {
    id: 'creator',
    name: 'Creator Sponsorship',
    shortName: 'Creator sponsorship',
    description: 'Brand deals, reels, YouTube integrations, and sponsored posts.',
    keywords: /\b(?:reel|reels|sponsorship|sponsored|brand deal|instagram|youtube integration|shoutout|influencer|creator|story|stories|usage rights|whitelisting|deliverables?)\b/i,
    missingChecks: [
      {
        id: 'deliverables',
        field: 'scope_size',
        category: 'deliverable',
        title: 'Exact deliverable count & format',
        detect: /\b\d+\s*(?:(?:instagram|insta|ig|youtube|yt|facebook|tiktok|sponsored|short)\s+)?(?:reels?|shorts?|videos?|stories|posts?|carousel)\b/i,
        question: 'How many exact reels, stories, or posts are included, and what duration?',
        why: 'Deliverable count and format determine production effort.',
        impact: 'high',
      },
      {
        id: 'usage_rights',
        field: 'technical',
        category: 'constraint',
        title: 'Usage rights & paid ad whitelisting',
        detect: /\b(?:usage rights|whitelisting|paid ads?|boost(?:ing)?|licensing|exclusivity|organic only)\b/i,
        question: 'Are paid ad usage rights, whitelisting, or category exclusivity required, and for how long?',
        why: 'Commercial usage rights are priced separately from organic posts.',
        impact: 'high',
      },
      {
        id: 'deadline',
        field: 'deadline',
        category: 'timeline',
        title: 'Draft & publish dates',
        detect: /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|\d+\s*(?:days?|weeks?)|diwali|holi|friday|monday|next week)\b/i,
        question: 'What are the draft review date and final posting date?',
        why: 'Brand approvals need buffer time before the publish deadline.',
        impact: 'high',
      },
      {
        id: 'budget',
        field: 'budget',
        category: 'budget',
        title: 'Fee & payment terms',
        detect: /₹|\brs\.?\s*\d|\$\s*\d|\b\d+(?:\.\d+)?\s*(?:k|lakh)\b|\bfee\b|\bbudget\b|\bpayment\b/i,
        question: 'What is the agreed sponsorship fee and payment schedule (advance vs. post-live)?',
        why: 'Payment milestones avoid post-campaign invoice delays.',
        impact: 'high',
      },
    ],
  },
  {
    id: 'video_editor',
    name: 'Video Editing',
    shortName: 'Video editing',
    description: 'YouTube edits, reels, podcasts, trailers, and commercial cuts.',
    keywords: /\b(?:video edit|edit my|youtube video|subtitles|captions|thumbnail|raw footage|color grad|b-?roll|aspect ratio|podcast edit|premiere|davinci|after effects|cuts?)\b/i,
    missingChecks: [
      {
        id: 'runtime_aspect',
        field: 'scope_size',
        category: 'technical',
        title: 'Final runtime & aspect ratio',
        detect: /\b(?:9:16|16:9|1:1|vertical|horizontal|landscape|portrait|\d+\s*(?:sec|seconds?|min|minutes?))\b/i,
        question: 'What is the target final video length and aspect ratio (16:9, 9:16, or both)?',
        why: 'Re-framing across aspect ratios changes editing time.',
        impact: 'high',
      },
      {
        id: 'footage',
        field: 'responsibilities',
        category: 'client_responsibility',
        title: 'Raw footage & brand assets',
        detect: /\b(?:raw footage|drive link|footage ready|assets provided|we will send|b-?roll)\b/i,
        question: 'How much raw footage are you sending, and will you supply music/brand fonts?',
        why: 'Turnaround starts only after all raw footage arrives.',
        impact: 'high',
      },
      {
        id: 'deadline',
        field: 'deadline',
        category: 'timeline',
        title: 'First cut & final delivery date',
        detect: /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|\d+\s*(?:days?|hours?|weeks?)|tomorrow|friday|monday|diwali)\b/i,
        question: 'By when do you need the first cut and final export?',
        why: 'Protects time for rendering and review rounds.',
        impact: 'high',
      },
      {
        id: 'budget',
        field: 'budget',
        category: 'budget',
        title: 'Editing fee & revision rounds',
        detect: /₹|\brs\.?\s*\d|\$\s*\d|\bbudget\b|\brate\b|\bper video\b/i,
        question: 'What is the budget per video and how many revision rounds are included?',
        why: 'Prevents unbounded re-edits after picture lock.',
        impact: 'medium',
      },
    ],
  },
  {
    id: 'designer',
    name: 'Brand & Graphic Design',
    shortName: 'Brand & design',
    description: 'Logos, brand identity, pitch decks, packaging, and UI kits.',
    keywords: /\b(?:logo|brand identity|brand guidelines|pitch deck|packaging|poster|brochure|typography|palette|figma|ui kit|illustration|social kit|design system)\b/i,
    missingChecks: [
      {
        id: 'deliverables',
        field: 'scope_size',
        category: 'deliverable',
        title: 'Final deliverables & file formats',
        detect: /\b(?:svg|png|pdf|figma|ai|eps|source files?|brand book|guidelines|\d+\s*(?:concepts?|slides?|posters?|screens?))\b/i,
        question: 'Which exact deliverables, concept count, and export formats (SVG, PNG, Figma, print PDF) do you need?',
        why: 'Concept count and source-file delivery directly affect scope.',
        impact: 'high',
      },
      {
        id: 'references',
        field: 'design',
        category: 'design',
        title: 'Visual direction & references',
        detect: /\b(?:moodboard|reference|palette|brand colors?|existing logo|style guide)\b/i,
        question: 'Can you share 2–3 visual references you like and any existing brand colors or fonts?',
        why: 'Avoids subjective redesign rounds.',
        impact: 'medium',
      },
      {
        id: 'deadline',
        field: 'deadline',
        category: 'timeline',
        title: 'Delivery timeline',
        detect: /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|\d+\s*(?:days?|weeks?)|friday|monday|diwali|next week)\b/i,
        question: 'By which date do you need initial concepts and final files?',
        why: 'Sets realistic review windows.',
        impact: 'high',
      },
      {
        id: 'budget',
        field: 'budget',
        category: 'budget',
        title: 'Design budget',
        detect: /₹|\brs\.?\s*\d|\$\s*\d|\bbudget\b|\b\d+(?:\.\d+)?\s*(?:k|lakh)\b/i,
        question: 'What budget range have you allocated for this design work?',
        why: 'Aligns concept exploration depth with budget.',
        impact: 'high',
      },
    ],
  },
  {
    id: 'vendor',
    name: 'Shop order',
    shortName: 'Shop order',
    description: 'Orders for tailors, printers, caterers, bakeries and other local shops.',
    keywords: /(?!)/, // recognised by its trade words, see detectLens
    // Size, material, flavour and so on come from the trade's own list (trades/index.js).
    missingChecks: [
      {
        id: 'budget',
        field: 'budget',
        category: 'budget',
        title: 'Agreed price',
        detect: /₹|\brs\.?\s*\d|\brupees?\b|\binr\b|\b\d+(?:\.\d+)?\s*(?:k|lakhs?|lac|thousand|hazaa?r)\b|\d\s*\/-/i,
        question: 'What price did you have in mind for this order?',
        questionHinglish: 'Is order ke liye aapka budget kitna hai?',
        why: 'Work started without an agreed price is the most common cause of disputes.',
        impact: 'high',
      },
      {
        id: 'advance',
        field: 'advance',
        category: 'constraint',
        title: 'Advance payment',
        detect: /\b(?:advance|token|deposit|bayana|booking amount|half (?:now|payment)|\d+\s*%)\b/i,
        question: 'How much advance will you pay to confirm the order?',
        questionHinglish: 'Order pakka karne ke liye kitna advance denge?',
        why: 'An advance covers material if the order is cancelled.',
        impact: 'medium',
      },
      {
        id: 'deadline',
        field: 'deadline',
        category: 'timeline',
        title: 'Delivery date',
        detect: /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|\d{1,2}\/\d{1,2}|\d+\s*(?:days?|din|weeks?)|diwali|holi|christmas|eid|(?:mon|tues|wednes|thurs|fri|satur|sun)day|kal|parso|tomorrow|today|aaj)\b/i,
        question: 'Which day do you need it?',
        questionHinglish: 'Kis din tak chahiye?',
        why: 'The date decides whether the order can be taken at all.',
        impact: 'high',
      },
    ],
  },
];

export const VALID_LENS_IDS = new Set(LENSES.map((l) => l.id));

export function getLens(id) {
  return LENSES.find((l) => l.id === id) || LENSES[0];
}

export function detectLens(text, requested = 'auto') {
  if (requested && requested !== 'auto' && VALID_LENS_IDS.has(requested)) {
    const lens = getLens(requested);
    return { id: lens.id, name: lens.name, shortName: lens.shortName, source: 'user' };
  }

  const input = String(text || '');
  const trades = shopTrades(input);
  if (trades.length > 0) {
    const lens = getLens('vendor');
    return { id: lens.id, name: lens.name, shortName: lens.shortName, source: 'auto' };
  }

  let best = null;
  let bestScore = 0;

  for (const lens of LENSES) {
    if (lens.id === 'auto') continue;
    const matches = input.match(new RegExp(lens.keywords.source, 'gi')) || [];
    if (matches.length > bestScore) {
      bestScore = matches.length;
      best = lens;
    }
  }

  const chosen = best || getLens('web_dev');
  return {
    id: chosen.id,
    name: chosen.name,
    shortName: chosen.shortName,
    source: best ? 'auto' : 'default',
  };
}
