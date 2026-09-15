---
name: add-payment-provider
description: Integrate a payment provider behind the neutral adapter and authoritative webhook reconciliation model. Use for adding or replacing checkout, transfer, subscription, or refund providers.
---

# Add Payment Provider

1. Read `../../../docs/PAYMENTS.md` and the provider's official current documentation. Record unsupported or unverified assumptions explicitly.
2. Implement `PaymentAdapter`; declare capabilities and keep provider SDK/payload details out of controllers and entitlement logic.
3. Create checkout from a server-owned `PlanPrice`. Never accept amount, currency, entitlement, or provider price authority from the client.
4. Verify webhook authenticity over raw bytes when required. Authenticate before parsing expensive payloads and reject malformed input.
5. Normalize a stable event ID, transaction ID, application reference, exact minor-unit amount, currency, and paid timestamp.
6. Persist the event before effects; enforce unique provider/event and provider/transaction indexes. Make reconciliation replay-safe and crash-recoverable.
7. Route mismatches to manual review. Emit user-room WebSocket updates only after durable settlement; retain REST status recovery.
8. Add sandbox, signature, duplicate, reordered, mismatch, retry, and replay tests; update env/docs; run `$security-review` and `$verify-changes`.
