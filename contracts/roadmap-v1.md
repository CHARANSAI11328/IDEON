# IDEON roadmap API v1

Send `POST /api/v1/roadmaps` with `Content-Type: application/json` and body `{"idea":"..."}` (or `{"idea":"...", "answers": {...}}` when refining a roadmap with clarifying answers). Trim the idea on both client and server and accept 12–1500 Unicode code points after trimming. The request schema describes the normalized input.

Return HTTP 200 with the response in [roadmap-v1.schema.json](roadmap-v1.schema.json). The root schema describes success. The request and error envelope are in `$defs.request` and `$defs.error`. See [the valid campus response](roadmap-v1.example.json).

Treat IDs as opaque URL path segments. A roadmap ID identifies one result. Plan IDs must be unique within a roadmap and stage IDs unique within a plan. Enforce these property-level uniqueness rules in addition to schema validation. Return exactly three complete approaches to the same outcome with materially different workflows. Return each plan's 3–8 stages in execution order. The frontend supplies Start, Finish, arrows and stage routes.

Use plain text for all display fields and HTTPS links for published tool sources. Use null for an unknown source or check date. Explain free-tier limits and price uncertainty in plain language. Empty tool arrays are allowed.

Errors use `{"error":{"code":"...","message":"...","requestId":"..."}}`. Use stable codes and safe, user-facing messages. Do not forward provider output.

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | invalid_input | Invalid JSON or idea |
| 429 | generation_limit | Generation limit reached |
| 502 | upstream_error | Invalid response or upstream failure |
| 503 | unavailable | Service unavailable or unconfigured |
| 504 | timeout | Generation timed out |

Use `Cache-Control: no-store` for generation responses. For a separate API origin, allow the frontend origin and JSON POST preflight via CORS.

