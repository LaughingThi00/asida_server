---
name: write-tests
description: Add focused Vitest unit, integration, security, and contract tests for this NestJS server. Use when adding behavior, fixing regressions, or strengthening critical paths.
---

# Write Tests

1. Map each invariant to the lowest-cost test that proves it; prefer behavior over implementation details.
2. Unit-test pure parsers, cryptography envelopes, status mapping, DTO validation, policies, and error branches.
3. Integration-test persistence idempotency, unique conflicts, authorization scope, refresh reuse, webhook replay, and settlement recovery.
4. Contract-test generated OpenAPI paths and web-facing response shapes. Keep REST recovery valid even when WebSocket delivery is absent.
5. For payments, include valid signature/auth, invalid payload, duplicate event, duplicate transaction, mismatch/manual review, retry, and durable-before-emit assertions.
6. Avoid real credentials and outbound production services; use deterministic fakes at provider boundaries.
7. Run the targeted test first, then `corepack yarn test`, followed by `$verify-changes` before handoff.
