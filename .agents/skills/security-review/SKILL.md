---
name: security-review
description: Review backend changes for authentication, authorization, injection, data exposure, payment, webhook, storage, and operational risks. Use before merging sensitive or externally reachable changes.
---

# Security Review

Read `../../../docs/SECURITY.md`, `SECURITY_REVIEW.md`, and the changed code. Report concrete findings by severity with file/line evidence; do not silently implement fixes unless requested.

Check:

- Exact CORS and trusted proxy configuration; secure host-only HttpOnly cookies; CSRF on every cookie-authenticated mutation.
- Authentication token entropy, hashing, expiry, rotation/reuse response, revocation, enumeration resistance, and OAuth validation.
- Object-level and organization-level authorization in database queries; deny-by-default permissions and admin audit coverage.
- DTO allowlisting, NoSQL/operator injection, log redaction, response shaping, secrets, SSRF, redirects, and active uploads.
- Server-owned payment values, webhook signature/auth, raw-body fidelity, unique idempotency keys, amount/currency matching, replay, and durable-before-notify order.
- Redis failure policy, rate limits, queue retry/dead-letter behavior, private GCS access, range parsing, and generation-aware delete.

Require regression tests for each high/critical finding and run `$verify-changes` after remediation.
