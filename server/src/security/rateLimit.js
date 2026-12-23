import { AppError } from '../errors.js';

export function resolveClientIp(req) {
  if (process.env.VERCEL) {
    const vercelIp = req.get('x-vercel-forwarded-for');
    if (vercelIp) return vercelIp.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createRateLimiter({ maxRequests = 30, windowMs = 10 * 60 * 1000 } = {}) {
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const ip = resolveClientIp(req);
    if (buckets.size > 5000) for (const [key, b] of buckets) if (now >= b.resetAt) buckets.delete(key);
    const entry = buckets.get(ip);

    if (!entry || now >= entry.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSec));
      return next(
        new AppError(429, 'RATE_LIMITED', `Too many requests. Please wait ${retryAfterSec}s and try again.`, {
          retryable: true,
        }),
      );
    }

    entry.count += 1;
    return next();
  };
}
