# IDEON — The Planning Notes for Projects

**Live Deployment:** https://ideon-notes.vercel.app

IDEON is a project-planning notebook that turns a student's project idea into **three distinct, actionable approaches** with interactive flowcharts, stage-by-stage checklists, and verified tool cost guidance.

## Architecture

- [`apps/web`](apps/web/README.md): React + TypeScript + Vite notebook frontend with offline-capable service worker, local roadmap persistence, and sequential flowchart reveal animations.
- [`apps/api`](apps/api/README.md): Node.js + TypeScript + Express v1 backend (`POST /api/v1/roadmaps`, `GET /healthz`) with Gemini structured output (`gemini-3.5-flash-lite`), schema & semantic validation, bounded single repair, backend-owned tool catalog, rate limiting, and safety checks.
- [`contracts`](contracts/roadmap-v1.md): Authoritative v1 API specification, JSON Schema, and campus fixture.
- [`api/index.ts`](api/index.ts) & [`vercel.json`](vercel.json): Unified Vercel deployment serving `apps/web/dist` and routing `/api/*` and `/healthz` to the Express API.

## Local Development

```powershell
# Terminal 1 — API
cd apps/api
npm ci
Copy-Item .env.example .env   # Add GEMINI_API_KEY (or set AI_PROVIDER=mock)
npm run dev

# Terminal 2 — Web
cd apps/web
npm ci
Copy-Item .env.example .env.local   # Set VITE_API_BASE_URL=http://127.0.0.1:8787
npm run dev
```

## Verification

- `cd apps/api && npm test` — 12/12 contract, validation, catalog, safety, rate-limit, timeout, and CORS tests.
- `cd apps/web && npm run build && npm test` — 6/6 Playwright end-to-end tests.
