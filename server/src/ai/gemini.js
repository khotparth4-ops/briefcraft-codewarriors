import { GoogleGenAI } from '@google/genai';
import { AppError } from '../errors.js';

export function createGeminiProvider({
  apiKey,
  model = 'gemini-3.5-flash-lite',
  fallbackModels = ['gemini-3.1-flash-lite', 'gemini-3.6-flash'],
  timeoutMs = 45000,
  hedgeMs = 4000,
  client = null,
}) {
  const ai = client || new GoogleGenAI({ apiKey });
  const [second, ...others] = fallbackModels.filter((m) => m && m !== model);
  // The fast model gets a second chance: its "high demand" errors usually pass within seconds.
  const models = second ? [model, second, ...(others.length ? [model, ...others] : [])] : [model];

  async function ask(candidate, { systemPrompt, parts, responseSchema }, abortSignal) {
    const response = await ai.models.generateContent({
      model: candidate,
      contents: [{ role: 'user', parts }],
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
        ...(responseSchema ? { responseSchema } : {}),
        temperature: 0.1,
        maxOutputTokens: 16384,
        // The bigger models think first by default, which costs 20 seconds a review does not have.
        ...(candidate === model ? {} : { thinkingConfig: { thinkingLevel: 'LOW' } }),
        abortSignal,
      },
    });
    const text = typeof response?.text === 'string' ? response.text.trim() : '';
    if (!text) throw new Error('empty answer');
    return { text, model: candidate };
  }

  /**
   * Gemini usually answers in 2 seconds but sometimes stalls for 30. So the next model starts as soon as
   * the current one fails, or after `hedgeMs` without an answer; the first good answer wins and the rest stop.
   */
  function generateJson({ systemPrompt, userPrompt, responseSchema, inlineData = null, budgetMs = timeoutMs }) {
    const parts = [{ text: userPrompt }];
    if (inlineData) parts.push({ inlineData: { mimeType: inlineData.mimeType, data: inlineData.data } });

    return new Promise((resolve, reject) => {
      const ctrl = new AbortController();
      const reasons = [];
      let next = 0;
      let failed = 0;
      let done = false;
      let hedge;
      let limit;

      const finish = (settle, value) => {
        if (done) return;
        done = true;
        clearTimeout(hedge);
        clearTimeout(limit);
        ctrl.abort();
        settle(value);
      };
      const giveUp = (reason) => {
        if (done) return;
        // The provider's own words go to the server log only; they never include client text.
        console.error('[ai]', [...reasons, reason].filter(Boolean).join(' | '));
        finish(reject, new AppError(502, 'AI_UNAVAILABLE', 'The AI is not answering right now. Please try again in a minute.', { retryable: true }));
      };
      const startNext = () => {
        clearTimeout(hedge);
        if (done || next >= models.length) return;
        const candidate = models[next];
        next += 1;
        if (next < models.length) hedge = setTimeout(startNext, hedgeMs);
        ask(candidate, { systemPrompt, parts, responseSchema }, ctrl.signal).then(
          (answer) => {
            if (!done && reasons.length) console.warn('[ai] answered by', candidate, 'after', reasons.join(' | '));
            finish(resolve, answer);
          },
          (err) => {
            if (done) return;
            failed += 1;
            reasons.push(`${candidate}: ${String(err?.message || err).replace(/AIza[\w-]+/g, '[key]').replace(/\s+/g, ' ').slice(0, 240)}`);
            if (failed === models.length) giveUp();
            else startNext();
          },
        );
      };

      limit = setTimeout(() => giveUp('no answer in time'), Math.min(budgetMs, timeoutMs));
      startNext();
    });
  }

  return { name: 'gemini', model, fallbackModels, generateJson };
}
