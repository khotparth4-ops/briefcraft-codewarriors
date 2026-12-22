import { GoogleGenAI } from '@google/genai';
import { AppError } from '../errors.js';

export function createGeminiProvider({ apiKey, model = 'gemini-2.5-flash-lite', fallbackModels = ['gemini-2.5-flash'], timeoutMs = 45000 }) {
  const ai = new GoogleGenAI({ apiKey });
  const models = [model, ...fallbackModels.filter((m) => m && m !== model)];

  async function generateJson({ systemPrompt, userPrompt, responseSchema, inlineData = null }) {
    let lastError = null;

    for (const candidate of models) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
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
            maxOutputTokens: 4096,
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

    throw new AppError(502, 'AI_UNAVAILABLE', `AI provider could not complete the request: ${lastError?.message || 'unknown error'}`, {
      retryable: true,
    });
  }

  return { name: 'gemini', model, fallbackModels, generateJson };
}
