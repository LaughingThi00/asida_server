# Base Server

Reusable NestJS modular-monolith backend for the sibling `web` repository. The server owns authentication, authorization, payments, reconciliation, media policy, configuration and admin decisions.

## Start

1. Enable Corepack and run `corepack yarn install --immutable`.
2. Copy `.env.example` to `.env`, replace every bootstrap secret, and start externally hosted MongoDB and Redis.
3. Seed enabled provider configuration, then run `corepack yarn dev`. Swagger is at `/docs`, machine-readable OpenAPI is at `/api-json`, and health is at `/health/live` and `/health/ready`.

`corepack yarn verify` runs the Prettier check, lint, typecheck, build, reproducible OpenAPI generation, and unit/integration/contract tests. Provider credentials are never required by the browser. Payment success is accepted only after a verified webhook is persisted and reconciled against the stored order; authenticated Socket.IO is only a post-settlement hint and REST remains recovery truth.
