---
name: add-module
description: Add a bounded NestJS feature module with explicit ownership, validation, authorization, persistence, documentation, and tests. Use when introducing a new backend domain or capability.
---

# Add Module

1. Identify the domain owner and dependencies. Avoid generic service dumping grounds and cross-module model access.
2. Create `src/modules/<feature>/` with module, controller, service, DTOs, schemas, and policy helpers only as needed.
3. Validate every external input with DTOs and perform resource-scoped authorization in the service query.
4. Use public IDs at API boundaries and ObjectIds internally. Add explicit indexes for access and uniqueness patterns.
5. Register the module in `AppModule`; keep infrastructure global only when truly cross-cutting.
6. Add permission checks, rate-limit category, audit events, feature flag, and idempotency where the operation demands them.
7. Add tests and OpenAPI annotations, update the relevant docs, then invoke `$verify-changes`.

Never expose Mongo documents directly or trust client-owned price, role, ownership, or provider state.
