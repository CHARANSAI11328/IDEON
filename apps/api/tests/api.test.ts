import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import Ajv2020Import from 'ajv/dist/2020.js';
import addFormatsImport from 'ajv-formats';
import { createApp } from '../src/app.js';
import { enrichTool } from '../src/catalog/tools.js';
import { loadConfig, type AppConfig } from '../src/config.js';
import { GeminiProvider } from '../src/providers/geminiProvider.js';
import { MockProvider } from '../src/providers/mockProvider.js';
import { ProviderRateLimitError, ProviderTimeoutError } from '../src/providers/types.js';
import type { ErrorResponse, RawProviderRoadmap, Roadmap } from '../src/types.js';
import { buildAndValidateRoadmap } from '../src/validation/roadmapValidator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.resolve(__dirname, '../../../contracts/roadmap-v1.schema.json');
const FIXTURE_PATH = path.resolve(__dirname, '../../../contracts/roadmap-v1.example.json');

const Ajv2020 =
  (Ajv2020Import as unknown as { default?: typeof Ajv2020Import.default }).default ??
  (Ajv2020Import as unknown as typeof Ajv2020Import.default);
const addFormats =
  (addFormatsImport as unknown as { default?: typeof addFormatsImport.default }).default ??
  (addFormatsImport as unknown as typeof addFormatsImport.default);

const schemaJson = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
const fixtureJson = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as Roadmap;

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const validateContract = ajv.compile<Roadmap>(schemaJson);
const validateErrorContract = ajv.compile<ErrorResponse>({
  $schema: schemaJson.$schema,
  ...schemaJson.$defs.error,
  $defs: schemaJson.$defs,
});

function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    port: 0,
    host: '127.0.0.1',
    nodeEnv: 'test',
    corsOrigins: ['http://localhost:5173'],
    aiProvider: 'mock',
    geminiApiKey: undefined,
    geminiModel: 'gemini-2.5-flash',
    requestTimeoutMs: 5000,
    maxOutputTokens: 4096,
    maxBodyBytes: 16_384,
    rateLimitWindowMs: 60_000,
    rateLimitMaxRequests: 10,
    catalogStaleDays: 90,
    ...overrides,
  };
}

async function withServer<T>(
  app: ReturnType<typeof createApp>,
  fn: (baseUrl: string) => Promise<T>
): Promise<T> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    server.close();
    throw new Error('Failed to bind test server');
  }
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('Codex fixture validates against authoritative JSON schema and uniqueness rules', () => {
  assert.equal(validateContract(fixtureJson), true);
  assert.equal(new Set(fixtureJson.plans.map((p) => p.id)).size, 3);
  for (const plan of fixtureJson.plans) {
    assert.equal(new Set(plan.stages.map((s) => s.id)).size, plan.stages.length);
  }
});

test('loadConfig rejects mock provider in production', () => {
  assert.throws(
    () => loadConfig({ NODE_ENV: 'production', AI_PROVIDER: 'mock' }),
    /AI_PROVIDER=mock is not permitted/
  );
});

test('POST /api/v1/roadmaps returns 3 distinct schema-valid plans for campus lost-and-found and general ideas', async () => {
  const app = createApp(testConfig(), { provider: new MockProvider(), disableLogging: true });

  await withServer(app, async (baseUrl) => {
    const campusIdea = '  Build a campus lost-and-found service so students can reclaim their belongings.  ';
    const res1 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: campusIdea }),
    });
    assert.equal(res1.status, 200);
    assert.equal(res1.headers.get('cache-control'), 'no-store');
    const data1 = (await res1.json()) as Roadmap;
    assert.equal(validateContract(data1), true);
    assert.equal(data1.idea, campusIdea.trim());
    assert.equal(data1.plans.length, 3);
    assert.match(data1.plans[0].name, /low-code/i);
    assert.match(data1.plans[1].name, /searchable/i);
    assert.match(data1.plans[2].name, /campus-only/i);

    const generalIdea = 'Create a study group scheduler for physics homework sessions.';
    const res2 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: generalIdea }),
    });
    assert.equal(res2.status, 200);
    const data2 = (await res2.json()) as Roadmap;
    assert.equal(validateContract(data2), true);
    assert.equal(data2.plans.length, 3);
    assert.doesNotMatch(data2.plans[0].name, /campus-only/i);
  });
});

test('Invalid input returns 400 invalid_input without calling provider', async () => {
  let providerCalls = 0;
  const spyProvider = new MockProvider(async (params) => {
    providerCalls++;
    return new MockProvider().generateRoadmap(params);
  });
  const app = createApp(testConfig(), { provider: spyProvider, disableLogging: true });

  await withServer(app, async (baseUrl) => {
    // Too short after trimming
    const shortRes = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: '   too short   ' }),
    });
    assert.equal(shortRes.status, 400);
    const shortBody = (await shortRes.json()) as ErrorResponse;
    assert.equal(validateErrorContract(shortBody), true);
    assert.equal(shortBody.error.code, 'invalid_input');

    // Too long (> 1500 code points)
    const longRes = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'a'.repeat(1501) }),
    });
    assert.equal(longRes.status, 400);

    // Malformed JSON
    const badJsonRes = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"idea": ',
    });
    assert.equal(badJsonRes.status, 400);

    assert.equal(providerCalls, 0);
  });
});

test('Unsafe content returns 400 invalid_input without calling provider, and model refusal is honored', async () => {
  let providerCalls = 0;
  const refusalProvider = new MockProvider(async () => {
    providerCalls++;
    return {
      raw: {
        refusalReason: 'Cannot assist with harmful requests.',
        title: '',
        plans: [],
      },
    };
  });

  const app = createApp(testConfig(), { provider: refusalProvider, disableLogging: true });

  await withServer(app, async (baseUrl) => {
    // Pre-flight filter catches obvious unsafe request with 0 provider calls
    const res1 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Build a ransomware keylogger tool for campus Wi-Fi.' }),
    });
    assert.equal(res1.status, 400);
    assert.equal(providerCalls, 0);

    // Model-level refusal also returns 400 invalid_input
    const res2 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Build a student planner app for weekly classes.' }),
    });
    assert.equal(res2.status, 400);
    const errBody = (await res2.json()) as ErrorResponse;
    assert.equal(errBody.error.code, 'invalid_input');
    assert.equal(providerCalls, 1);
  });
});

test('Mismatched schema triggers one bounded repair, and returns 502 if repair also fails', async () => {
  let callCount = 0;
  const badThenGoodProvider = new MockProvider(async (params) => {
    callCount++;
    if (callCount === 1) {
      return {
        raw: {
          refusalReason: null,
          title: 'Broken',
          plans: [],
        },
      };
    }
    return new MockProvider().generateRoadmap(params);
  });

  const app1 = createApp(testConfig(), { provider: badThenGoodProvider, disableLogging: true });
  await withServer(app1, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Build a study flashcard web app for biology.' }),
    });
    assert.equal(res.status, 200);
    assert.equal(callCount, 2);
  });

  let alwaysBadCalls = 0;
  const alwaysBadProvider = new MockProvider(async () => {
    alwaysBadCalls++;
    return {
      raw: {
        refusalReason: null,
        title: 'Still Broken',
        plans: [],
      },
    };
  });
  const app2 = createApp(testConfig(), { provider: alwaysBadProvider, disableLogging: true });
  await withServer(app2, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Build a study flashcard web app for biology.' }),
    });
    assert.equal(res.status, 502);
    const body = (await res.json()) as ErrorResponse;
    assert.equal(validateErrorContract(body), true);
    assert.equal(body.error.code, 'upstream_error');
    assert.equal(alwaysBadCalls, 2);
  });
});

test('Validation rejects repeated stages, missing completion checks, and duplicate plans', () => {
  const validBase: RawProviderRoadmap = {
    refusalReason: null,
    title: 'Sample',
    plans: [
      {
        name: 'Plan A',
        summary: 'Summary A',
        tradeoff: 'Tradeoff A',
        difficulty: 'beginner',
        costSummary: 'Free locally.',
        stages: [
          { title: 'Step one', action: 'Do one', why: 'Why one', doneWhen: 'One passes test', toolNames: [] },
          { title: 'Step two', action: 'Do two', why: 'Why two', doneWhen: 'Two passes test', toolNames: [] },
          { title: 'Step three', action: 'Do three', why: 'Why three', doneWhen: 'Three passes test', toolNames: [] },
        ],
      },
      {
        name: 'Plan B',
        summary: 'Summary B',
        tradeoff: 'Tradeoff B',
        difficulty: 'intermediate',
        costSummary: 'Free tier.',
        stages: [
          { title: 'Build API', action: 'Write API', why: 'Need API', doneWhen: 'API returns 200', toolNames: [] },
          { title: 'Build UI', action: 'Write UI', why: 'Need UI', doneWhen: 'UI renders form', toolNames: [] },
          { title: 'Test app', action: 'Run tests', why: 'Verify flow', doneWhen: 'All tests pass', toolNames: [] },
        ],
      },
      {
        name: 'Plan C',
        summary: 'Summary C',
        tradeoff: 'Tradeoff C',
        difficulty: 'advanced',
        costSummary: 'Paid hosting.',
        stages: [
          { title: 'Setup auth', action: 'Add OAuth', why: 'Restrict access', doneWhen: 'Login succeeds', toolNames: [] },
          { title: 'Setup DB', action: 'Create tables', why: 'Persist data', doneWhen: 'Query returns row', toolNames: [] },
          { title: 'Deploy app', action: 'Push to host', why: 'Go live', doneWhen: 'Healthz returns 200', toolNames: [] },
        ],
      },
    ],
  };

  // Repeated stage
  const repeatedStage = structuredClone(validBase);
  repeatedStage.plans[0].stages[1].title = 'Step one';
  assert.equal(buildAndValidateRoadmap(repeatedStage, 'Valid project idea here', 90).ok, false);

  // Missing / trivial doneWhen
  const trivialDone = structuredClone(validBase);
  trivialDone.plans[0].stages[0].doneWhen = 'done';
  assert.equal(buildAndValidateRoadmap(trivialDone, 'Valid project idea here', 90).ok, false);

  // Duplicate plans
  const dupPlans = structuredClone(validBase);
  dupPlans.plans[1].name = 'Plan A';
  assert.equal(buildAndValidateRoadmap(dupPlans, 'Valid project idea here', 90).ok, false);
});

test('Tool catalog marks unknown and stale tools as unverified and distinguishes free_local vs free_tier', () => {
  const now = new Date('2026-12-05T00:00:00Z');

  const local = enrichTool('SQLite', 90, now);
  assert.equal(local.costStatus, 'free_local');
  assert.equal(local.sourceUrl, 'https://www.sqlite.org/copyright.html');

  const freeTier = enrichTool('Supabase', 90, now);
  assert.equal(freeTier.costStatus, 'free_tier');

  const unknown = enrichTool('MysteryPaidTool9000', 90, now);
  assert.equal(unknown.costStatus, 'unverified');
  assert.equal(unknown.sourceUrl, null);
  assert.equal(unknown.checkedAt, null);
  assert.match(unknown.costNote, /Check the official vendor website/i);

  const staleDate = new Date('2028-01-01T00:00:00Z');
  const stale = enrichTool('Supabase', 90, staleDate);
  assert.equal(stale.costStatus, 'unverified');
  assert.match(stale.costNote, /stale/i);
});

test('Timeouts return 504 timeout', async () => {
  const slowProvider = new MockProvider(
    ({ signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(new ProviderTimeoutError()));
      })
  );
  const app = createApp(testConfig({ requestTimeoutMs: 50 }), {
    provider: slowProvider,
    disableLogging: true,
  });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Build a campus bike sharing tracker.' }),
    });
    assert.equal(res.status, 504);
    const body = (await res.json()) as ErrorResponse;
    assert.equal(validateErrorContract(body), true);
    assert.equal(body.error.code, 'timeout');
  });
});

test('Rate limiting returns 429 generation_limit and upstream 429 maps to 429', async () => {
  const app = createApp(testConfig({ rateLimitMaxRequests: 2, rateLimitWindowMs: 60_000 }), {
    provider: new MockProvider(),
    disableLogging: true,
  });

  await withServer(app, async (baseUrl) => {
    const payload = JSON.stringify({ idea: 'Build a campus bike sharing tracker.' });
    const r1 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    const r2 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    const r3 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    assert.ok(r3.headers.get('retry-after'));
    const body = (await r3.json()) as ErrorResponse;
    assert.equal(validateErrorContract(body), true);
    assert.equal(body.error.code, 'generation_limit');
  });

  const throttledProvider = new MockProvider(async () => {
    throw new ProviderRateLimitError();
  });
  const app2 = createApp(testConfig(), { provider: throttledProvider, disableLogging: true });
  await withServer(app2, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Build a campus bike sharing tracker.' }),
    });
    assert.equal(res.status, 429);
  });
});

test('Unconfigured credentials return 503 unavailable and /healthz never leaks secrets', async () => {
  const unconfigured = new GeminiProvider({
    apiKey: undefined,
    model: 'gemini-2.5-flash',
    maxOutputTokens: 2048,
  });
  const app1 = createApp(testConfig({ aiProvider: 'gemini' }), {
    provider: unconfigured,
    disableLogging: true,
  });

  await withServer(app1, async (baseUrl) => {
    const h1 = await fetch(`${baseUrl}/healthz`);
    assert.equal(h1.status, 200);
    assert.deepEqual(await h1.json(), {
      status: 'ok',
      version: '1',
      provider: 'gemini',
      configured: false,
    });

    const r1 = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea: 'Build a campus bike sharing tracker.' }),
    });
    assert.equal(r1.status, 503);
    const errBody = (await r1.json()) as ErrorResponse;
    assert.equal(errBody.error.code, 'unavailable');
  });

  const secretKey = 'super-secret-gemini-key-do-not-leak';
  const configured = new GeminiProvider({
    apiKey: secretKey,
    model: 'gemini-2.5-flash',
    maxOutputTokens: 2048,
  });
  const app2 = createApp(testConfig({ aiProvider: 'gemini', geminiApiKey: secretKey }), {
    provider: configured,
    disableLogging: true,
  });
  await withServer(app2, async (baseUrl) => {
    const h2 = await fetch(`${baseUrl}/healthz`);
    const text = await h2.text();
    assert.equal(h2.status, 200);
    assert.equal(text.includes(secretKey), false);
    assert.deepEqual(JSON.parse(text), {
      status: 'ok',
      version: '1',
      provider: 'gemini',
      configured: true,
    });
  });
});

test('CORS restricts origins and allows JSON POST preflight for configured origin', async () => {
  const app = createApp(testConfig({ corsOrigins: ['http://localhost:5173'] }), {
    provider: new MockProvider(),
    disableLogging: true,
  });

  await withServer(app, async (baseUrl) => {
    const allowedPreflight = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type',
      },
    });
    assert.equal(allowedPreflight.headers.get('access-control-allow-origin'), 'http://localhost:5173');

    const blockedPreflight = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://evil.example.com',
        'Access-Control-Request-Method': 'POST',
      },
    });
    assert.equal(blockedPreflight.headers.get('access-control-allow-origin'), null);
  });
});

test('Extended builder fields (ideOptions, designPalettes, credentials, checklist, clarifyingQuestions) and answers validate', async () => {
  let receivedAnswers: Record<string, string> | undefined;
  const spyProvider = new MockProvider(async (params) => {
    receivedAnswers = params.answers;
    return new MockProvider().generateRoadmap(params);
  });
  const app = createApp(testConfig(), { provider: spyProvider, disableLogging: true });

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/v1/roadmaps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idea: 'Build a student portfolio website with an admin CMS portal.',
        answers: { 'Which coding environment are you using?': 'Antigravity' },
      }),
    });
    assert.equal(res.status, 200);
    const data = (await res.json()) as Roadmap;
    assert.equal(validateContract(data), true);
    assert.deepEqual(receivedAnswers, { 'Which coding environment are you using?': 'Antigravity' });
    assert.ok(Array.isArray(data.clarifyingQuestions) && data.clarifyingQuestions.length >= 1);
    const webPlan = data.plans[1];
    assert.ok(webPlan.stages[0].ideOptions && webPlan.stages[0].ideOptions.length === 3);
    assert.ok(webPlan.stages[1].designPalettes && webPlan.stages[1].designPalettes.length === 2);
    assert.ok(webPlan.stages[2].credentials && webPlan.stages[2].credentials.length === 2);
    assert.equal(webPlan.stages[0].tools[0].costStatus, 'free_local');
  });
});
