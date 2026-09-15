---
name: new-project-init
description: Initialize a new deployment of this NestJS base, including bootstrap environment, runtime configuration, infrastructure, provider setup, and verification. Use for first-time setup, cloning the base, or preparing a new environment.
---

# New Project Init

1. Read `../../../docs/NEW_PROJECT_CHECKLIST.md`, `ENVIRONMENT.md`, and `DEPLOYMENT.md` completely.
2. Copy `.env.example` to a local secret store; generate independent high-entropy config, access-token, and refresh-token secrets. Never commit values.
3. Provision MongoDB, Redis, and a private GCS bucket. Configure exact HTTPS web/API origins, `TRUST_PROXY`, and secure cookies for production.
4. Run `corepack yarn install --immutable`, `corepack yarn config:validate`, and `corepack yarn config:seed -- --actor bootstrap`.
5. Add plans and provider price IDs through the server-owned catalog. Keep provider credentials in Config Manager, not frontend env.
6. Register webhook URLs under `/api/v1/webhooks/*`, then exercise signed sandbox events, duplicate delivery, mismatch/manual-review, and REST recovery.
7. Run `$verify-changes`. Do not enable a provider or feature flag until its integration check passes.

Preserve the REST `/api/v1` contract, unversioned health routes, private media model, and payment authority boundaries.
