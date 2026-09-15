---
name: update-docs
description: Keep API, security, environment, provider, storage, operations, and architecture documentation aligned with code. Use whenever behavior or deployment requirements change.
---

# Update Docs

1. Identify affected contracts with `rg`; update the smallest authoritative documents under `../../../docs/`.
2. Document bootstrap env separately from Config Manager keys. Mark secrets and state whether each value belongs on server or web.
3. For payment changes, cover checkout inputs/outputs, webhook URL/auth/signature, event IDs, exact units, idempotency, retries, status mapping, WebSocket namespace/event, and REST recovery.
4. For auth/security changes, update cookie, CSRF, expiry, session, rate-limit, audit, and threat-model guidance.
5. For storage/infrastructure changes, include provisioning, IAM, lifecycle, readiness, backup, rollback, and failure behavior.
6. Regenerate OpenAPI rather than manually editing `openapi/openapi.json`.
7. Keep `REFERENCE_REVIEW.md` honest about licenses and Adopt/Adapt/Reject decisions. Do not present unverified provider assumptions as facts.
8. Run `$verify-changes` and ensure README navigation reaches the updated document.
