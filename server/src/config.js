import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  NODE_ENV: z.string().default('development'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_FALLBACK_MODELS: z.string().default('gemini-3.1-flash-lite,gemini-3.6-flash'),
  RATE_LIMIT_PER_10MIN: z.coerce.number().int().positive().default(60),
  MAX_REQUEST_CHARS: z.coerce.number().int().positive().default(20000),
  MIN_REQUEST_CHARS: z.coerce.number().int().positive().default(20),
  ANALYSIS_DEADLINE_SECONDS: z.coerce.number().int().positive().default(50),
});

export function loadConfig(env = process.env) {
  const parsed = EnvSchema.parse(env);
  const apiKey = (parsed.GEMINI_API_KEY || '').trim();
  return Object.freeze({
    port: parsed.PORT,
    nodeEnv: parsed.NODE_ENV,
    clientOrigins: parsed.CLIENT_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
    geminiApiKey: apiKey,
    geminiModel: parsed.GEMINI_MODEL,
    geminiFallbackModels: parsed.GEMINI_FALLBACK_MODELS.split(',').map((s) => s.trim()).filter(Boolean),
    rateLimitPer10Min: parsed.RATE_LIMIT_PER_10MIN,
    maxRequestChars: parsed.MAX_REQUEST_CHARS,
    minRequestChars: parsed.MIN_REQUEST_CHARS,
    analysisDeadlineMs: parsed.ANALYSIS_DEADLINE_SECONDS * 1000,
    mode: apiKey ? 'live' : 'quick_check',
  });
}

export const config = loadConfig();
