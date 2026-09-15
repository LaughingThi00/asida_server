# Reference review

The local references are private and declare `UNLICENSED`; no source was copied. Public Supastarter documentation was used only for product-level patterns.

| Area | Adopt | Adapt | Reject |
|---|---|---|---|
| TVL Pay2S | Unique transfer reference, bearer-authenticated webhook, user-scoped realtime update, polling fallback | Put endpoints under `/api/v1`, persist provider transaction ID, exact amount/currency matching, manual review, timing-safe token check | Scanning recent pending orders; accepting overpayment as paid; `process.env` inside controller; synthetic undocumented Pay2S QR payload |
| TVL Socket.IO | Credentialed namespace and user room | Authenticate the HttpOnly access cookie during handshake; emit only after durable reconciliation | Using sockets as payment authority or exposing a client-controlled room join |
| Lou Paddle | Capability adapter, official SDK, raw-body verification, unique webhook event, reconciliation | Provider-neutral payment order and webhook service; preserve ignored/failed receipts | Provider-specific controller dependencies; swallowing every settlement error indefinitely |
| Lou configuration | Explicit seed list, encrypted DB values | AES-256-GCM metadata, versioning, cache invalidation, bootstrap/runtime split | Reading security bootstrap values from Mongo or seeding every process variable |
| Web basecode | Generated OpenAPI, payment polling, server-owned decisions, SSE notifications | Add optional payment-only Socket.IO as latency optimization | WebSocket/Firebase solely for notifications; client-side confirmation/provisioning |
| Supastarter public docs | Optional organizations, provider abstractions, admin, mail, jobs, launch checklist | Implement in NestJS/Mongo rather than copying its stack | Proprietary code or framework-specific internals |

Reference weaknesses worth avoiding include unbounded fallback scans, non-constant-time secret comparisons, mixed env/config access, JWTs in browser-managed storage, and settlement without a unique provider transaction invariant.
