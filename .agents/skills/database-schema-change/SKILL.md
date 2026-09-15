---
name: database-schema-change
description: Safely evolve Mongoose schemas, indexes, and stored data with compatibility and rollback planning. Use for field, index, constraint, lifecycle, or migration changes.
---

# Database Schema Change

1. Read `../../../docs/MONGODB.md` and locate every reader and writer with `rg`.
2. Classify the change as additive, backfill, dual-read/write, constraint tightening, index migration, or destructive cleanup.
3. Prefer additive rollout: deploy tolerant readers, backfill idempotently in bounded batches, then enforce constraints in a later release.
4. Define indexes in the schema, including partial/sparse semantics where needed. Check duplicate data before unique-index creation.
5. Keep API public IDs stable. Do not leak ObjectIds or rename stored enums without a transition path.
6. Make migration scripts resumable, observable, environment-gated, and safe to rerun. Document rollback and backup requirements.
7. Test old and new document shapes plus duplicate/concurrency behavior, then run `$verify-changes`.

Never rely on production `autoIndex`; apply reviewed indexes through deployment operations.
