export type AIProviderName = 'gemini' | 'mock';

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  corsOrigins: string[];
  aiProvider: AIProviderName;
  geminiApiKey: string | undefined;
  geminiModel: string;
  requestTimeoutMs: number;
  maxOutputTokens: number;
  maxBodyBytes: number;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  catalogStaleDays: number;
  supabaseUrl?: string;
  supabasePublishableKey?: string;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = (env.NODE_ENV ?? 'development').trim();
  const rawProvider = (env.AI_PROVIDER ?? 'gemini').trim().toLowerCase();

  let aiProvider: AIProviderName = rawProvider === 'mock' ? 'mock' : 'gemini';
  if (nodeEnv === 'production' && aiProvider === 'mock') {
    throw new Error('AI_PROVIDER=mock is not permitted when NODE_ENV=production.');
  }

  const corsOrigins = (env.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  const geminiApiKey = env.GEMINI_API_KEY?.trim() || undefined;

  return {
    port: parsePositiveInt(env.PORT, 8787),
    host: (env.HOST ?? '127.0.0.1').trim(),
    nodeEnv,
    corsOrigins,
    aiProvider,
    geminiApiKey,
    geminiModel: (env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite').trim(),
    requestTimeoutMs: parsePositiveInt(env.REQUEST_TIMEOUT_MS, 45_000),
    maxOutputTokens: parsePositiveInt(env.MAX_OUTPUT_TOKENS, 8192),
    maxBodyBytes: parsePositiveInt(env.MAX_BODY_BYTES, 16_384),
    rateLimitWindowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60_000),
    rateLimitMaxRequests: parsePositiveInt(env.RATE_LIMIT_MAX_REQUESTS, 10),
    catalogStaleDays: parsePositiveInt(env.CATALOG_STALE_DAYS, 90),
    supabaseUrl: (env.SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? 'https://adrgsozyspwnkdypdrbh.supabase.co').trim(),
    supabasePublishableKey: (env.SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_QZFzJ0YozNsPTyxaIDqsvQ_CYmPJFxW').trim(),
  };
}
