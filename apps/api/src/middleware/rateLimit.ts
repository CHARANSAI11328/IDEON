import type { NextFunction, Request, Response } from 'express';
import type { ErrorResponse } from '../types.js';

interface WindowEntry {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  now?: () => number;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const store = new Map<string, WindowEntry>();
  const nowFn = options.now ?? (() => Date.now());

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = nowFn();

    // Opportunistic cleanup to keep memory bounded
    if (store.size > 1000) {
      for (const [key, entry] of store.entries()) {
        if (entry.resetAt <= now) {
          store.delete(key);
        }
      }
    }

    const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = store.get(clientKey);

    if (!existing || existing.resetAt <= now) {
      store.set(clientKey, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      const requestId = (res.locals.requestId as string) || 'unknown';
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Retry-After', String(retryAfterSec));
      const body: ErrorResponse = {
        error: {
          code: 'generation_limit',
          message: 'Generation limit reached. Please wait a moment and try again.',
          requestId,
        },
      };
      res.locals.outcome = 'generation_limit';
      res.status(429).json(body);
      return;
    }

    existing.count += 1;
    next();
  };
}
