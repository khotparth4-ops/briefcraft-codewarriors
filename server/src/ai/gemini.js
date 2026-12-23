import { GoogleGenAI } from '@google/genai';
import { AppError } from '../errors.js';

export function createGeminiProvider({ apiKey, model = 'gemini-3.5-flash-lite', fallbackModels = ['gemini-3.8-flash', 'gemini-2.5-flash'], timeoutMs = 45000 }) {
  const ai = new GoogleGenAI({ apiKey });
  const models = [model, ...fallbackModels.filter((m) => m && m !== model)];

  async function generateJson({ systemPrompt, userPrompt, responseSchema, inlineData = null, budgetMs = timeoutMs }) {
    let lastError = null;
    const deadline = Date.now() + Math.min(budgetMs, timeoutMs);

    // All models share one time budget, so the page always gets an answer before the host cuts the request off.
    for (const [i, candidate] of models.entries()) {
      const left = deadline - Date.now();
      if (left < 1500) break;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), i < models.length - 1 ? left * 0.6 : left);
      try {
        const parts = [{ text: userPrompt }];
        if (inlineData) {
          parts.push({ inlineData: { mimeType: inlineData.mimeType, data: inlineData.data } });
        }
        const response = await ai.models.generateContent({
          model: candidate,
          contents: [{ role: 'user', parts }],
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            ...(responseSchema ? { responseSchema } : {}),
            temperature: 0.1,
            maxOutputTokens: 16384,
            abortSignal: ctrl.signal,
          },
        });
        const text = typeof response?.text === 'string' ? response.text.trim() : '';
        if (!text) throw new Error(`Empty response from ${candidate}`);
        return { text, model: candidate };
      } catch (err) {
        lastError = err;
      } finally {
        clearTimeout(timer);
      }
    }

    // The provider's own words go to the server log only; they never include client text.
    console.error('[ai]', models.join(', '), String(lastError?.message || 'timed out').replace(/AIza[\w-]+/g, '[key]').slice(0, 300));
    throw new AppError(502, 'AI_UNAVAILABLE', 'The AI is not answering right now. Please try again in a minute.', {
      retryable: true,
    });
  }

  return { name: 'gemini', model, fallbackModels, generateJson };
}
