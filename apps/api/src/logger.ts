import type { TokenUsage } from './types.js';

export interface RequestLogEntry {
  timestamp: string;
  requestId: string;
  method: string;
  path: string;
  status: number;
  outcome: string;
  latencyMs: number;
  usage?: TokenUsage;
}

export function logRequest(entry: RequestLogEntry): void {
  // Structured log: never include raw ideas, API keys, prompts, or raw provider responses.
  const payload: Record<string, unknown> = {
    timestamp: entry.timestamp,
    requestId: entry.requestId,
    method: entry.method,
    path: entry.path,
    status: entry.status,
    outcome: entry.outcome,
    latencyMs: entry.latencyMs,
  };
  if (entry.usage) {
    payload.usage = entry.usage;
  }
  console.log(JSON.stringify(payload));
}
