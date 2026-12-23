import express from 'express';
import { z } from 'zod';
import { AppError } from '../errors.js';
import { VALID_LENS_IDS } from '../analysis/lenses.js';
import { analyzeRequest } from '../ai/pipeline.js';
import { compareScope } from '../ai/scope.js';
import { suggestFeatures } from '../ai/suggest.js';
import { extractMedia } from '../ai/extract.js';

export function createApiRouter({ cfg, provider, rateLimiter }) {
  const router = express.Router();

  const AnalyseBody = z.object({
    text: z.string().min(cfg.minRequestChars, `Please enter at least ${cfg.minRequestChars} characters.`).max(cfg.maxRequestChars, `Requests are limited to ${cfg.maxRequestChars.toLocaleString()} characters.`),
    domain: z.string().optional().default('auto'),
  });

  router.get('/health', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      mode: provider ? 'live' : 'quick_check',
      provider: provider ? provider.name : 'rules',
      model: provider ? provider.model : 'rules-only',
      fallbackModels: provider ? provider.fallbackModels : [],
      limits: {
        minRequestChars: cfg.minRequestChars,
        maxRequestChars: cfg.maxRequestChars,
        maxMediaBytes: 3 * 1024 * 1024,
      },
      endpoints: [
        'GET /api/health',
        'POST /api/analyse',
        'POST /api/compare-scope',
        'POST /api/suggest',
        'POST /api/extract',
      ],
    });
  });

  async function handleAnalyse(req, res, next) {
    try {
      const parsed = AnalyseBody.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid request payload.');
      }
      if (!VALID_LENS_IDS.has(parsed.data.domain)) {
        throw new AppError(400, 'INVALID_DOMAIN', `Unknown project type "${parsed.data.domain}".`);
      }
      const out = await analyzeRequest(parsed.data.text, {
        domain: parsed.data.domain,
        provider,
        deadlineMs: cfg.analysisDeadlineMs,
      });
      res.set('Cache-Control', 'no-store');
      res.json(out);
    } catch (err) {
      next(err);
    }
  }

  router.post('/analyse', rateLimiter, handleAnalyse);
  router.post('/analyze', rateLimiter, handleAnalyse);

  router.post('/compare-scope', rateLimiter, async (req, res, next) => {
    try {
      const { baseline, text } = req.body || {};
      const out = await compareScope({ baseline, text, provider });
      res.set('Cache-Control', 'no-store');
      res.json(out);
    } catch (err) {
      next(err);
    }
  });

  router.post('/suggest', rateLimiter, async (req, res, next) => {
    try {
      const { baseline, projectType } = req.body || {};
      const out = await suggestFeatures({ baseline, projectType, provider });
      res.set('Cache-Control', 'no-store');
      res.json(out);
    } catch (err) {
      next(err);
    }
  });

  router.post('/extract', rateLimiter, async (req, res, next) => {
    try {
      const { mimeType, dataBase64, filename } = req.body || {};
      const out = await extractMedia({ mimeType, dataBase64, filename, provider });
      res.set('Cache-Control', 'no-store');
      res.json(out);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
