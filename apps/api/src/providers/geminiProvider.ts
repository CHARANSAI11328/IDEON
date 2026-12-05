import { GoogleGenAI } from '@google/genai';
import type { ProviderResult, RawProviderRoadmap } from '../types.js';
import {
  buildUserPrompt,
  PROVIDER_RESPONSE_JSON_SCHEMA,
  SYSTEM_INSTRUCTION,
} from './prompt.js';
import {
  type AIProvider,
  type GenerateRoadmapParams,
  ProviderRateLimitError,
  ProviderTimeoutError,
  ProviderUnavailableError,
  ProviderUnconfiguredError,
  ProviderUpstreamError,
} from './types.js';

export interface GeminiProviderOptions {
  apiKey?: string;
  model: string;
  maxOutputTokens: number;
}

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini';
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly maxOutputTokens: number;
  private client?: GoogleGenAI;

  constructor(options: GeminiProviderOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model;
    this.maxOutputTokens = options.maxOutputTokens;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  private getClient(): GoogleGenAI {
    if (!this.isConfigured()) {
      throw new ProviderUnconfiguredError();
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this.client;
  }

  async generateRoadmap(params: GenerateRoadmapParams): Promise<ProviderResult> {
    const client = this.getClient();
    const userPrompt = buildUserPrompt(params.idea, params.repairHint, params.answers);

    try {
      const response = await client.models.generateContent({
        model: this.model,
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseJsonSchema: PROVIDER_RESPONSE_JSON_SCHEMA,
          maxOutputTokens: this.maxOutputTokens,
          temperature: 0.4,
          abortSignal: params.signal,
        },
      });

      const finishReason = response.candidates?.[0]?.finishReason;
      if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT') {
        return {
          raw: {
            refusalReason: 'This project idea was blocked by safety filters.',
            title: '',
            plans: [],
          },
          usage: {
            promptTokens: response.usageMetadata?.promptTokenCount,
            outputTokens: response.usageMetadata?.candidatesTokenCount,
            totalTokens: response.usageMetadata?.totalTokenCount,
          },
        };
      }

      const text = response.text;
      if (!text) {
        throw new ProviderUpstreamError('Gemini returned an empty response.');
      }

      let parsed: RawProviderRoadmap;
      try {
        parsed = JSON.parse(text) as RawProviderRoadmap;
      } catch {
        throw new ProviderUpstreamError('Gemini returned invalid JSON.');
      }

      return {
        raw: parsed,
        usage: {
          promptTokens: response.usageMetadata?.promptTokenCount,
          outputTokens: response.usageMetadata?.candidatesTokenCount,
          totalTokens: response.usageMetadata?.totalTokenCount,
        },
      };
    } catch (error: unknown) {
      if (
        error instanceof ProviderUnconfiguredError ||
        error instanceof ProviderUpstreamError
      ) {
        throw error;
      }

      if (params.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        throw new ProviderTimeoutError();
      }

      const status =
        typeof error === 'object' && error !== null && 'status' in error
          ? Number((error as { status: unknown }).status)
          : undefined;

      if (status === 429) {
        throw new ProviderRateLimitError();
      }
      if (status === 503) {
        throw new ProviderUnavailableError();
      }
      if (status === 408 || status === 504) {
        throw new ProviderTimeoutError();
      }

      throw new ProviderUpstreamError('Upstream AI generation failed.');
    }
  }
}
