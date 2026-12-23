import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { loadConfig } from './config.js';
import { AppError } from './errors.js';
import { createGeminiProvider } from './ai/gemini.js';
import { createRateLimiter } from './security/rateLimit.js';
import { createApiRouter } from './routes/api.js';

/** Kept identical to vercel.json, which sets it for the static pages (a test compares the two). */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://apis.google.com https://www.gstatic.com https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com https://accounts.google.com/gsi/",
  "frame-src https://*.firebaseapp.com https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function isSameOrigin(req) {
  const src = req.get('origin') || (req.method === 'GET' ? req.get('referer') : '');
  if (!src) return false;
  try {
    return new URL(src).host === req.get('host');
  } catch {
    return false;
  }
}

export function createApp({ cfg = loadConfig(), provider = undefined, accessLog = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.VERCEL ? true : 'loopback');

  const resolvedProvider = provider !== undefined
    ? provider
    : cfg.geminiApiKey
      ? createGeminiProvider({
          apiKey: cfg.geminiApiKey,
          model: cfg.geminiModel,
          fallbackModels: cfg.geminiFallbackModels,
          timeoutMs: cfg.analysisDeadlineMs,
        })
      : null;

  // Baseline security headers
  app.use((_req, res, next) => {
    res.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    next();
  });

  app.use(
    cors((req, cb) => {
      const origin = req.get('origin');
      if (!origin || isSameOrigin(req) || cfg.clientOrigins.includes(origin)) {
        return cb(null, { origin: true, allowedHeaders: ['Content-Type', 'Authorization'] });
      }
      return cb(new AppError(403, 'CORS_BLOCKED', 'Origin not allowed by CORS.'));
    }),
  );

  // Bounded body sizes: 512 KB for normal JSON, 4.5 MB only for /extract (3 MB base64 media)
  const smallJson = express.json({ limit: '512kb' });
  const mediaJson = express.json({ limit: '4.5mb' });
  app.use((req, res, next) => (/\/extract$/.test(req.path) ? mediaJson : smallJson)(req, res, next));

  // Privacy-preserving access log: NEVER logs client request text
  if (accessLog && cfg.nodeEnv !== 'test' && !process.env.NODE_TEST_CONTEXT) {
    app.use((req, res, next) => {
      const t0 = Date.now();
      res.on('finish', () => {
        console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - t0}ms bytes=${req.headers['content-length'] ?? 0}`);
      });
      next();
    });
  }

  const rateLimiter = createRateLimiter({ maxRequests: cfg.rateLimitPer10Min });
  const apiRouter = createApiRouter({ cfg, provider: resolvedProvider, rateLimiter });

  app.use('/api', apiRouter);

  // Serve built React SPA when running locally as a single process
  const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  if (!process.env.VERCEL && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist, { index: 'index.html' }));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile('index.html', { root: clientDist });
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (res.headersSent) return;
    if (err instanceof AppError) {
      return res.status(err.status).json({
        error: { code: err.code, message: err.message, retryable: err.retryable },
      });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds size limit.' } });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } });
    }
    if (err?.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: { code: 'BAD_REQUEST', message: 'The request could not be read. Send plain JSON.' } });
    }
    console.error('[server]', err?.message || err);
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.' } });
  });

  return app;
}
