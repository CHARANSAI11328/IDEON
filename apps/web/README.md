# IDEON web

IDEON is a React and TypeScript notebook for comparing three project plans and working through their stages.

From the repository root, use Node.js 22.12+ and npm:

```powershell
cd apps/web
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Set `VITE_IDEON_DEV_FIXTURE=true` in `.env.local` to run labeled samples in development. The exact idea in the contract example opens its three campus-specific plans. Other ideas use generic sample workflows and retain the submitted text. A production build uses the API even when this flag is set.

```powershell
npm run build
npm run preview
npm test
```

The browser suite uses installed Chrome by default. Set `IDEON_BROWSER_CHANNEL=msedge` to use Microsoft Edge. Build first so the test suite can verify the production build, including its service worker. The API success and error responses in the suite are intercepted test responses.

## API integration

- Use [the roadmap contract](../../contracts/roadmap-v1.md) and [JSON Schema](../../contracts/roadmap-v1.schema.json) from commit `9cc2daf`.
- Implement the versioned JSON POST endpoint and return exactly three plans with stable, distinct IDs, ordered stages and safe error envelopes.
- Set the public `VITE_API_BASE_URL` at build time. Leave it empty for same-origin routing. Allow the web origin and JSON POST preflight if the API is cross-origin. Keep provider credentials on the server.
- Serve `dist/` at the origin root over HTTPS. Configure SPA rewrites for `/notes` and `/roadmaps/*` to `/index.html`, preserving real asset and API routes. Serve `/sw.js` with revalidation so clients pick up new shells.
- Check a successful live request, each supported error status and a refresh of a nested stage URL against the integrated deployment.

The worker precaches the built shell. Successful roadmaps and last-opened stages live in browser storage for the same origin. The app surfaces missing records and failed writes. Generation uses a POST outside the worker cache and requires connectivity. Install availability depends on browser and platform support. The self-hosted fonts are distributed under the SIL Open Font License. See the licenses for [Patrick Hand](public/OFL-Patrick-Hand.txt) and [Caveat](public/OFL-Caveat.txt).
