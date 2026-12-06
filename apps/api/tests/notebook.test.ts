import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApp } from '../src/app.js';
import type { AppConfig } from '../src/config.js';
import { MockProvider } from '../src/providers/mockProvider.js';

function testConfig(): AppConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    nodeEnv: 'test',
    corsOrigins: ['http://localhost:5173'],
    aiProvider: 'mock',
    geminiApiKey: undefined,
    geminiModel: 'gemini-3.5-flash-lite',
    requestTimeoutMs: 5000,
    maxOutputTokens: 4096,
    maxBodyBytes: 16_384,
    rateLimitWindowMs: 60_000,
    rateLimitMaxRequests: 20,
    catalogStaleDays: 90,
    supabaseUrl: 'https://example.supabase.co',
    supabasePublishableKey: 'sb_publishable_test',
  };
}

function makeFakeSupabase(userId: string, store: Map<string, Array<Record<string, unknown>>>) {
  return {
    from(table: string) {
      let filterUserId = '';
      let filterRoadmapId = '';
      let updatePatch: Record<string, unknown> | null = null;
      let op: 'select' | 'upsert' | 'update' | 'delete' = 'select';

      const builder: Record<string, unknown> = {
        select() {
          return builder;
        },
        eq(col: string, val: string) {
          if (col === 'user_id' || col === 'id') filterUserId = val;
          if (col === 'client_roadmap_id') filterRoadmapId = val;
          return builder;
        },
        order() {
          return builder;
        },
        upsert(payload: Record<string, unknown> | Array<Record<string, unknown>>) {
          op = 'upsert';
          const items = Array.isArray(payload) ? payload : [payload];
          const existing = store.get(`${table}:${userId}`) ?? [];
          for (const item of items) {
            existing.push(item);
          }
          store.set(`${table}:${userId}`, existing);
          return {
            select: () => ({
              single: async () => ({ data: items[0], error: null }),
            }),
            then: (resolve: (v: { data: unknown; error: null }) => void) =>
              resolve({ data: items, error: null }),
          };
        },
        update(patch: Record<string, unknown>) {
          op = 'update';
          updatePatch = patch;
          return builder;
        },
        delete() {
          op = 'delete';
          return builder;
        },
        async maybeSingle() {
          if (table === 'profiles') {
            return {
              data: {
                id: userId,
                display_name: userId === 'user-a' ? 'Alice' : 'Bob',
                email: `${userId}@example.com`,
                last_opened_path: '/notebook',
              },
              error: null,
            };
          }
          if (op === 'update' && updatePatch) {
            const list = store.get(`projects:${filterUserId || userId}`) ?? [];
            const found = list.find((r) => r.client_roadmap_id === filterRoadmapId);
            if (!found) return { data: null, error: null };
            Object.assign(found, updatePatch);
            return { data: found, error: null };
          }
          return { data: null, error: null };
        },
        async single() {
          return {
            data: {
              id: userId,
              display_name: userId === 'user-a' ? 'Alice' : 'Bob',
              email: `${userId}@example.com`,
              last_opened_path: (updatePatch?.last_opened_path as string) ?? '/notebook',
            },
            error: null,
          };
        },
        then(resolve: (v: { data: unknown; error: null }) => void) {
          if (op === 'delete') {
            const list = store.get(`projects:${filterUserId || userId}`) ?? [];
            store.set(
              `projects:${filterUserId || userId}`,
              list.filter((r) => r.client_roadmap_id !== filterRoadmapId)
            );
            resolve({ data: null, error: null });
            return;
          }
          const rows = store.get(`${table}:${filterUserId || userId}`) ?? [];
          resolve({ data: rows, error: null });
        },
      };
      return builder;
    },
  };
}

test('notebook endpoints reject unauthenticated and invalid tokens with 401', async () => {
  const store = new Map<string, Array<Record<string, unknown>>>();
  const app = createApp(testConfig(), {
    provider: new MockProvider(),
    disableLogging: true,
    tokenVerifier: async (token) => {
      if (token === 'token-a') {
        return {
          userId: 'user-a',
          email: 'a@example.com',
          supabase: makeFakeSupabase('user-a', store) as never,
        };
      }
      return null;
    },
  });

  const server = app.listen(0);
  const port = (server.address() as AddressInfo).port;
  try {
    const noAuth = await fetch(`http://127.0.0.1:${port}/api/v1/notebook`);
    assert.equal(noAuth.status, 401);

    const badAuth = await fetch(`http://127.0.0.1:${port}/api/v1/notebook`, {
      headers: { Authorization: 'Bearer invalid-token' },
    });
    assert.equal(badAuth.status, 401);
  } finally {
    server.close();
  }
});

test('notebook isolates projects per user and validates lastOpenedPath', async () => {
  const store = new Map<string, Array<Record<string, unknown>>>();
  const app = createApp(testConfig(), {
    provider: new MockProvider(),
    disableLogging: true,
    tokenVerifier: async (token) => {
      if (token === 'token-a' || token === 'token-b') {
        const userId = token === 'token-a' ? 'user-a' : 'user-b';
        return {
          userId,
          email: `${userId}@example.com`,
          supabase: makeFakeSupabase(userId, store) as never,
        };
      }
      return null;
    },
  });

  const server = app.listen(0);
  const port = (server.address() as AddressInfo).port;
  try {
    const roadmap = {
      version: '1',
      id: 'rm_alice_1',
      title: 'Alice Project',
      idea: 'Build a private student planner app for campus',
      plans: [
        { id: 'p1', name: 'Plan 1', stages: [{ id: 's1', title: 'Step 1' }] },
        { id: 'p2', name: 'Plan 2', stages: [{ id: 's1', title: 'Step 1' }] },
        { id: 'p3', name: 'Plan 3', stages: [{ id: 's1', title: 'Step 1' }] },
      ],
    };

    const saveRes = await fetch(`http://127.0.0.1:${port}/api/v1/notebook/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-a',
      },
      body: JSON.stringify({ roadmap }),
    });
    assert.equal(saveRes.status, 200);

    const aliceGet = await fetch(`http://127.0.0.1:${port}/api/v1/notebook`, {
      headers: { Authorization: 'Bearer token-a' },
    });
    assert.equal(aliceGet.status, 200);
    const aliceBody = (await aliceGet.json()) as { projects: unknown[] };
    assert.equal(aliceBody.projects.length, 1);

    const bobGet = await fetch(`http://127.0.0.1:${port}/api/v1/notebook`, {
      headers: { Authorization: 'Bearer token-b' },
    });
    assert.equal(bobGet.status, 200);
    const bobBody = (await bobGet.json()) as { projects: unknown[] };
    assert.equal(bobBody.projects.length, 0);

    const badPath = await fetch(`http://127.0.0.1:${port}/api/v1/notebook/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-a',
      },
      body: JSON.stringify({ lastOpenedPath: 'https://evil.example' }),
    });
    assert.equal(badPath.status, 400);
  } finally {
    server.close();
  }
});
