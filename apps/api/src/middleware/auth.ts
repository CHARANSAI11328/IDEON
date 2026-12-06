import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';
import type { AppConfig } from '../config.js';
import type { ErrorResponse } from '../types.js';

export interface AuthContext {
  userId: string;
  email: string | null;
  supabase: SupabaseClient;
}

export type TokenVerifier = (
  token: string,
  config: AppConfig
) => Promise<AuthContext | null>;

export async function defaultTokenVerifier(
  token: string,
  config: AppConfig
): Promise<AuthContext | null> {
  if (!config.supabaseUrl || !config.supabasePublishableKey) {
    return null;
  }

  const supabase = createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return null;
  }

  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    supabase,
  };
}

export function createRequireAuth(
  config: AppConfig,
  verifier: TokenVerifier = defaultTokenVerifier
) {
  return async function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const requestId = (res.locals.requestId as string) || 'unknown';
    const header = req.headers.authorization;
    const token =
      typeof header === 'string' && header.startsWith('Bearer ')
        ? header.slice(7).trim()
        : '';

    if (!token) {
      res.setHeader('Cache-Control', 'no-store');
      res.locals.outcome = 'unauthorized';
      const body: ErrorResponse = {
        error: {
          code: 'unauthorized',
          message: 'Sign in to access your personal notebook.',
          requestId,
        },
      };
      res.status(401).json(body);
      return;
    }

    try {
      const auth = await verifier(token, config);
      if (!auth) {
        res.setHeader('Cache-Control', 'no-store');
        res.locals.outcome = 'unauthorized';
        const body: ErrorResponse = {
          error: {
            code: 'unauthorized',
            message: 'Your session is invalid or expired. Please sign in again.',
            requestId,
          },
        };
        res.status(401).json(body);
        return;
      }
      res.locals.auth = auth;
      next();
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      res.locals.outcome = 'unavailable';
      const body: ErrorResponse = {
        error: {
          code: 'unavailable',
          message: 'Unable to verify your session right now.',
          requestId,
        },
      };
      res.status(503).json(body);
    }
  };
}
