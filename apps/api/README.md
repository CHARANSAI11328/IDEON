# IDEON API (`apps/api`)

Production-intended Node.js/TypeScript backend for **IDEON — The Planning Notes for Projects**, implementing [the roadmap v1 contract](../../contracts/roadmap-v1.md) and [JSON Schema](../../contracts/roadmap-v1.schema.json).

## Endpoints

- `GET /healthz`: Returns `{ status: "ok", version: "1", provider, configured }` with `Cache-Control: no-store`. Never prints secrets or API keys.
- `POST /api/v1/roadmaps`: Accepts `{"idea":"..."}` (trimmed, 12–1500 Unicode code points), validates input and safety, calls the configured AI provider once (with at most one bounded repair attempt within the original request deadline), enriches tools from the backend-owned catalog, assigns URL-safe IDs server-side, and returns `200` with a schema-validated roadmap or a structured error envelope `{"error":{"code","message","requestId"}}`.

## Local development

### 1. API server (`apps/api`)

```powershell
cd apps/api
npm ci
Copy-Item .env.example .env
# Set GEMINI_API_KEY in .env (or AI_PROVIDER=mock for offline local testing)
npm run dev
```

Build and run tests:

```powershell
cd apps/api
npm run typecheck
npm run build
npm test
```

### 2. Web frontend (`apps/web`)

```powershell
cd apps/web
npm ci
Copy-Item .env.example .env.local
# In .env.local, set VITE_API_BASE_URL=http://127.0.0.1:8787
npm run dev
```

## Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `8787` | HTTP listen port |
| `HOST` | `127.0.0.1` | HTTP bind host |
| `NODE_ENV` | `development` | Runtime environment (`production` forbids `AI_PROVIDER=mock`) |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:4173` | Comma-separated allowed frontend origins |
| `AI_PROVIDER` | `gemini` | `gemini` (production) or `mock` (tests/local offline only) |
| `GEMINI_API_KEY` | — | Server-side Gemini API key (keep secret; never expose to client) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model supporting structured JSON output |
| `REQUEST_TIMEOUT_MS` | `45000` | End-to-end provider deadline in milliseconds |
| `MAX_OUTPUT_TOKENS` | `4096` | Upper bound on model output tokens |
| `MAX_BODY_BYTES` | `16384` | Maximum JSON request body size in bytes |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate-limit window duration in milliseconds |
| `RATE_LIMIT_MAX_REQUESTS` | `10` | Max `POST /api/v1/roadmaps` requests per IP per window |
| `CATALOG_STALE_DAYS` | `90` | Days after which catalog price checks become `unverified` |

## Rate limiting

`POST /api/v1/roadmaps` is protected by a per-IP fixed-window rate limiter (`src/middleware/rateLimit.ts`) returning HTTP `429` (`generation_limit`) and a `Retry-After` header. The default in-memory store is intended for single-instance deployments; **multi-instance deployments must use a shared store (e.g. Redis)** so limits are enforced consistently across instances.

## Tool catalog and price trust

Model output only supplies plain tool names (`toolNames`). After validation, `src/catalog/tools.ts` enriches each tool with backend-owned `costStatus` (`free_local`, `free_tier`, `paid`, `unverified`), `costNote`, `sourceUrl`, and `checkedAt`. Unknown tools and entries older than `CATALOG_STALE_DAYS` are marked `unverified` with guidance on what the student must check.

## Safety, privacy, and logging

- Student ideas are wrapped as untrusted content inside `<student_project_idea>` delimiters; no tools, URL fetching, or code execution are enabled.
- Pre-flight safety checks and model-level refusal handling reject unsafe projects with `400 invalid_input` without generating implementation instructions.
- Structured JSON logs record `timestamp`, `requestId`, `method`, `path`, `status`, `outcome`, `latencyMs`, and aggregate `usage` tokens—never raw ideas, API keys, prompts, or raw provider responses.
- Users should be advised not to submit credentials or personal data in project ideas.
