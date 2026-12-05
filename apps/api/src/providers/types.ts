import type { ProviderResult } from '../types.js';

export interface GenerateRoadmapParams {
  idea: string;
  signal: AbortSignal;
  repairHint?: string;
  answers?: Record<string, string>;
}

export interface AIProvider {
  readonly name: string;
  isConfigured(): boolean;
  generateRoadmap(params: GenerateRoadmapParams): Promise<ProviderResult>;
}

export class ProviderUnconfiguredError extends Error {
  constructor(message = 'The AI planning service is not configured.') {
    super(message);
    this.name = 'ProviderUnconfiguredError';
  }
}

export class ProviderRateLimitError extends Error {
  constructor(message = 'The AI provider rate limit was reached.') {
    super(message);
    this.name = 'ProviderRateLimitError';
  }
}

export class ProviderTimeoutError extends Error {
  constructor(message = 'The AI provider request timed out.') {
    super(message);
    this.name = 'ProviderTimeoutError';
  }
}

export class ProviderUnavailableError extends Error {
  constructor(message = 'The AI provider is temporarily unavailable.') {
    super(message);
    this.name = 'ProviderUnavailableError';
  }
}

export class ProviderUpstreamError extends Error {
  constructor(message = 'The AI provider returned an invalid response.') {
    super(message);
    this.name = 'ProviderUpstreamError';
  }
}
