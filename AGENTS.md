# Server agent rules

Read `docs/NEW_PROJECT_CHECKLIST.md` and record product choices in `docs/PROJECT_DECISIONS.md` before specializing this basecode.

- NestJS remains a feature-oriented modular monolith. Avoid `forwardRef`, generic service buckets and premature microservices.
- Controllers validate and delegate. Mongo schemas use explicit indexes, bounded queries and opaque public IDs.
- Only bootstrap configuration reads environment directly. Runtime provider secrets use the allowlisted encrypted Config Manager.
- Keep `.env.example` as the naming contract in every fork and deployment. Update the example, readers, and docs together when a key changes. Use `APP_ENV` for the server deployment label and keep deployment-specific values in the secret store.
- HttpOnly cookie authentication requires exact CORS, Origin and CSRF validation. Never expose tokens to browser storage.
- Webhooks are authenticated first, persisted idempotently, reconciled against amount/currency/reference, then allowed to provision. A browser callback or socket message never proves payment.
- Payment WebSocket events are hints after authoritative settlement; REST status polling is the recovery path. Notification realtime remains SSE.
- GCS buckets are private; media authorization and range delivery stay server-side. Reject SVG by default.
- Update DTO-driven OpenAPI and tests with behavior. Run `yarn verify`; do not hide failures.
