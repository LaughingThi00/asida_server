---
name: verify-changes
description: Run and interpret the server quality gates, generated contract checks, and deployment sanity checks. Use before handoff, review, release, or after broad changes.
---

# Verify Changes

1. Inspect `git status --short` and preserve unrelated user changes.
2. Run `corepack yarn lint`, `corepack yarn typecheck`, and targeted tests while iterating.
3. Run `corepack yarn verify`; this covers lint, types, all Vitest suites, production build, and OpenAPI generation.
4. Run `corepack yarn config:validate` with the intended environment when deployment configuration changed.
5. Inspect `openapi/openapi.json` for expected `/api/v1` routes, cookie security scheme, and DTO response/request shapes.
6. If runtime infrastructure is available, check `/health/live`, `/health/ready`, one authenticated flow, checkout, webhook replay, WebSocket event, and REST recovery.
7. Report exact commands, outcomes, skipped external checks, and remaining provider-specific prerequisites. Do not commit or push without explicit authorization.
