import type { Request, Response } from 'express';
import type { AppConfig } from '../config.js';
import {
  type AIProvider,
  ProviderRateLimitError,
  ProviderTimeoutError,
  ProviderUnavailableError,
  ProviderUnconfiguredError,
  ProviderUpstreamError,
} from '../providers/types.js';
import type { ErrorCode, ErrorResponse, TokenUsage } from '../types.js';
import { buildAndValidateRoadmap, validateRoadmapRequest } from '../validation/roadmapValidator.js';
import { checkIdeaSafety } from '../validation/safety.js';

function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  requestId: string
): void {
  res.setHeader('Cache-Control', 'no-store');
  res.locals.outcome = code;
  const payload: ErrorResponse = {
    error: {
      code,
      message,
      requestId,
    },
  };
  res.status(status).json(payload);
}

function mergeUsage(a?: TokenUsage, b?: TokenUsage): TokenUsage | undefined {
  if (!a && !b) return undefined;
  return {
    promptTokens: (a?.promptTokens ?? 0) + (b?.promptTokens ?? 0),
    outputTokens: (a?.outputTokens ?? 0) + (b?.outputTokens ?? 0),
    totalTokens: (a?.totalTokens ?? 0) + (b?.totalTokens ?? 0),
  };
}

export function createRoadmapsHandler(config: AppConfig, provider: AIProvider) {
  return async function handlePostRoadmaps(req: Request, res: Response): Promise<void> {
    const requestId = (res.locals.requestId as string) || 'unknown';
    res.setHeader('Cache-Control', 'no-store');

    const reqValidation = validateRoadmapRequest(req.body);
    if (!reqValidation.ok || !reqValidation.idea) {
      sendError(
        res,
        400,
        'invalid_input',
        reqValidation.message ?? 'Check that your idea is between 12 and 1,500 characters, then try again.',
        requestId
      );
      return;
    }

    const safety = checkIdeaSafety(reqValidation.idea);
    if (!safety.safe) {
      sendError(
        res,
        400,
        'invalid_input',
        safety.reason ?? 'This project idea cannot be planned.',
        requestId
      );
      return;
    }

    if (!provider.isConfigured()) {
      sendError(
        res,
        503,
        'unavailable',
        'The planning service is unavailable. Try again later.',
        requestId
      );
      return;
    }

    const controller = new AbortController();
    const startedAt = Date.now();
    const timeoutHandle = setTimeout(() => {
      controller.abort();
    }, config.requestTimeoutMs);

    try {
      const firstResult = await provider.generateRoadmap({
        idea: reqValidation.idea,
        signal: controller.signal,
        answers: reqValidation.answers,
      });
      res.locals.usage = firstResult.usage;

      let validation = buildAndValidateRoadmap(
        firstResult.raw,
        reqValidation.idea,
        config.catalogStaleDays
      );

      if (validation.refused) {
        sendError(
          res,
          400,
          'invalid_input',
          validation.refusalMessage ?? 'This project idea cannot be planned.',
          requestId
        );
        return;
      }

      // Bounded single repair attempt only within the original request deadline
      const remainingMs = config.requestTimeoutMs - (Date.now() - startedAt);
      if (!validation.ok && !controller.signal.aborted && remainingMs > 2000) {
        const repairResult = await provider.generateRoadmap({
          idea: reqValidation.idea,
          signal: controller.signal,
          repairHint: validation.reason,
          answers: reqValidation.answers,
        });
        res.locals.usage = mergeUsage(firstResult.usage, repairResult.usage);

        validation = buildAndValidateRoadmap(
          repairResult.raw,
          reqValidation.idea,
          config.catalogStaleDays
        );

        if (validation.refused) {
          sendError(
            res,
            400,
            'invalid_input',
            validation.refusalMessage ?? 'This project idea cannot be planned.',
            requestId
          );
          return;
        }
      }

      if (!validation.ok || !validation.roadmap) {
        sendError(
          res,
          502,
          'upstream_error',
          'The planning service returned an unusable response. Try again.',
          requestId
        );
        return;
      }

      res.locals.outcome = 'success';
      res.status(200).json(validation.roadmap);
    } catch (error: unknown) {
      if (error instanceof ProviderTimeoutError || controller.signal.aborted) {
        sendError(
          res,
          504,
          'timeout',
          'The planning service took too long to respond. Try again.',
          requestId
        );
        return;
      }
      if (error instanceof ProviderRateLimitError) {
        sendError(
          res,
          429,
          'generation_limit',
          'You’ve reached the generation limit. Give it a little time, then try again.',
          requestId
        );
        return;
      }
      if (error instanceof ProviderUnconfiguredError || error instanceof ProviderUnavailableError) {
        sendError(
          res,
          503,
          'unavailable',
          'The planning service is unavailable. Try again later.',
          requestId
        );
        return;
      }
      if (error instanceof ProviderUpstreamError) {
        sendError(
          res,
          502,
          'upstream_error',
          'The planning service returned an unusable response. Try again.',
          requestId
        );
        return;
      }

      sendError(
        res,
        502,
        'upstream_error',
        'The planning service returned an unusable response. Try again.',
        requestId
      );
    } finally {
      clearTimeout(timeoutHandle);
    }
  };
}
