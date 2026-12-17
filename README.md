# Dateu Server

Reusable NestJS modular-monolith backend for the sibling `web` repository. The server owns authentication, authorization, payments, reconciliation, media policy, configuration and admin decisions.

The Dateu product flow and deployment contract are documented in [Dateu](docs/DATEU.md) and [Project Decisions](docs/PROJECT_DECISIONS.md).

## Start

1. Enable Corepack and run `corepack yarn install --frozen-lockfile`.
2. Copy `.env.example` to `.env`, replace every bootstrap secret, and start externally hosted MongoDB and Redis.
3. Run `yarn config:validate`, seed enabled provider configuration, then run `corepack yarn dev`. Local Swagger is at `/docs`, machine-readable OpenAPI is at `/api-json`, and health is at `/health/live` and `/health/ready`.

Use `.env.example` as the naming contract for forks and deployments. Before exposing the service, apply the proxy, TLS, and origin restrictions in [Deployment](docs/DEPLOYMENT.md).

`corepack yarn verify` runs the Prettier check, lint, typecheck, build, reproducible OpenAPI generation, and unit/integration/contract tests. Provider credentials are never required by the browser. Payment success is accepted only after a verified webhook is persisted and reconciled against the stored order; authenticated Socket.IO is only a post-settlement hint and REST remains recovery truth.
