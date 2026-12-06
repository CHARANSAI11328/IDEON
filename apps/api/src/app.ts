import crypto from 'node:crypto';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import type { AppConfig } from './config.js';
import { logRequest } from './logger.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { createRequireAuth, type TokenVerifier } from './middleware/auth.js';
import { GeminiProvider } from './providers/geminiProvider.js';
import { MockProvider } from './providers/mockProvider.js';
import type { AIProvider } from './providers/types.js';
import { createNotebookRouter } from './routes/notebook.js';
import { createRoadmapsHandler } from './routes/roadmaps.js';
import type { ErrorResponse, TokenUsage } from './types.js';

export interface CreateAppOptions {
  provider?: AIProvider;
  disableLogging?: boolean;
  now?: () => number;
  tokenVerifier?: TokenVerifier;
}

export function createProviderFromConfig(config: AppConfig): AIProvider {
  if (config.aiProvider === 'mock') {
    return new MockProvider();
  }
  return new GeminiProvider({
    apiKey: config.geminiApiKey,
    model: config.geminiModel,
    maxOutputTokens: config.maxOutputTokens,
  });
}

export function createApp(config: AppConfig, options: CreateAppOptions = {}) {
  const app = express();
  const provider = options.provider ?? createProviderFromConfig(config);

  app.disable('x-powered-by');
  app.use(helmet());

  // Assign requestId and log structured outcome on finish
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();
    res.locals.requestId = requestId;
    res.locals.outcome = 'unknown';

    res.on('finish', () => {
      if (options.disableLogging) return;
      logRequest({
        timestamp: new Date().toISOString(),
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        outcome: String(res.locals.outcome || res.statusCode),
        latencyMs: Date.now() - startTime,
        usage: res.locals.usage as TokenUsage | undefined,
      });
    });
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser / same-origin requests without Origin header
        if (!origin) {
          callback(null, true);
          return;
        }
        if (config.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    })
  );

  app.use('/api/v1/notebook', express.json({ limit: '512kb' }));
  app.use(express.json({ limit: config.maxBodyBytes }));

  // Handle malformed JSON or oversized payload in contract error format
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError || (typeof err === 'object' && err !== null && 'type' in err && (err as { type: string }).type === 'entity.too.large')) {
      const requestId = (res.locals.requestId as string) || 'unknown';
      res.setHeader('Cache-Control', 'no-store');
      res.locals.outcome = 'invalid_input';
      const body: ErrorResponse = {
        error: {
          code: 'invalid_input',
          message: 'Invalid JSON or request body exceeds allowed size.',
          requestId,
        },
      };
      res.status(400).json(body);
      return;
    }
    next(err);
  });

  app.get('/healthz', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.locals.outcome = 'ok';
    res.status(200).json({
      status: 'ok',
      version: '1',
      provider: provider.name,
      configured: provider.isConfigured(),
    });
  });

  const rateLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
    now: options.now,
  });

  app.post('/api/v1/roadmaps', rateLimiter, createRoadmapsHandler(config, provider));
  app.use(
    '/api/v1/notebook',
    createRequireAuth(config, options.tokenVerifier),
    createNotebookRouter()
  );

  return app;
}
