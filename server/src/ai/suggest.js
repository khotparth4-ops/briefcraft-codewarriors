import { z } from 'zod';
import { AppError } from '../errors.js';

const SuggestSchema = z.object({
  suggestions: z.array(z.object({
    title: z.string().min(1).max(120),
    rationale: z.string().max(300),
    effort: z.enum(['small', 'medium', 'large']).default('medium'),
  })).default([]),
});

function parseJsonStrict(raw) {
  return JSON.parse(String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim());
}

export async function suggestFeatures({ baseline, projectType = 'web_dev', provider }) {
  if (!provider) {
    throw new AppError(503, 'AI_NOT_CONFIGURED', 'Optional feature ideas require a configured AI key (GEMINI_API_KEY).');
  }
  const reqs = Array.isArray(baseline?.requirements) ? baseline.requirements : [];
  if (!reqs.length) {
    throw new AppError(400, 'EMPTY_BASELINE', 'Provide the current requirements to suggest optional ideas.');
  }

  const existing = reqs.map((r) => `${r.title} ${r.detail || ''}`).join('\n').toLowerCase();
  const res = await provider.generateJson({
    systemPrompt: `You suggest 4 practical, optional Phase-2 or value-add feature ideas for a client brief.
Rules:
1. Never repeat anything already mentioned in the baseline.
2. Every idea is strictly optional and never confirmed.
3. Return ONLY valid JSON: { "suggestions": [{ "title": string, "rationale": string, "effort": "small|medium|large" }] }`,
    userPrompt: `Project type: ${projectType}\nExisting scope:\n${reqs.map((r) => `- ${r.title}`).join('\n')}`,
  });

  const parsed = SuggestSchema.parse(parseJsonStrict(res.text));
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
