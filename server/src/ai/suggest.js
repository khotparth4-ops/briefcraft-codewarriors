import { z } from 'zod';
import { AppError } from '../errors.js';
import { findPii, maskText, unmaskDeep } from '../security/pii.js';
import { VALID_LENS_IDS } from '../analysis/lenses.js';
import { aiEnum, aiList, aiString, cleanBaseline, parseAiJson } from './json.js';

const SuggestSchema = z.object({
  suggestions: aiList(z.object({
    title: z.string().min(1).transform((s) => s.slice(0, 120)),
    rationale: aiString(300),
    effort: aiEnum(['small', 'medium', 'large'], 'medium'),
  })),
});

export async function suggestFeatures({ baseline, projectType = 'web_dev', provider }) {
  if (!provider) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'Optional feature ideas require a configured AI key (GEMINI_API_KEY).');
  }
  const reqs = cleanBaseline(baseline);
  const lens = VALID_LENS_IDS.has(projectType) ? projectType : 'web_dev';
  if (!reqs.length) {
    throw new AppError(400, 'EMPTY_BASELINE', 'Provide the current requirements to suggest optional ideas.');
  }

  const scope = reqs.map((r) => `- ${r.title}`).join('\n');
  const pii = findPii(scope);
  const existing = reqs.map((r) => `${r.title} ${r.detail || ''}`).join('\n').toLowerCase();
  const res = await provider.generateJson({
    systemPrompt: `You suggest 4 practical, optional Phase-2 or value-add feature ideas for a client brief.
Rules:
1. Never repeat anything already mentioned in the baseline.
2. Every idea is strictly optional and never confirmed.
3. Return ONLY valid JSON: { "suggestions": [{ "title": string, "rationale": string, "effort": "small|medium|large" }] }`,
    userPrompt: `Project type: ${lens}\nExisting scope:\n${maskText(scope, pii)}`,
  });

  const parsed = unmaskDeep(parseAiJson(SuggestSchema, res.text), pii);
  const filtered = parsed.suggestions
    .filter((s) => !existing.includes(s.title.toLowerCase()))
    .slice(0, 5)
    .map((s, idx) => ({
      id: `IDEA-${idx + 1}`,
      ...s,
      confirmed: false,
      optional: true,
    }));

  return {
    model: res.model || provider.model,
    suggestions: filtered,
  };
}
