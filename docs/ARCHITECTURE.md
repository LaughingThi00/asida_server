# Architecture

This is a feature-module modular monolith. HTTP controllers validate transport data; services enforce use cases; MongoDB is authoritative; Redis holds expiring coordination state only. Cross-feature behavior is expressed through narrow services/adapters rather than circular modules.

Payment sequence: authenticated checkout creates a pending order and immutable reference; provider accepts money; verified webhook is inserted under a unique provider/event key; transaction amount, currency and order identity are reconciled; settlement changes durable state; only then is `payment.status.changed` emitted to the authenticated user room. `GET /api/v1/payments/:paymentId` is always the recovery truth.

Notification transport is deliberately different: REST for state and recovery, SSE for foreground realtime, Web Push for background OS delivery. Payment Socket.IO must not be reused as a generic event bus.

Plans own price, currency, provider mapping and entitlement values. Checkout accepts a plan-price ID rather than a browser-supplied amount. Optional action pricing consumes credits through a materialized account plus immutable ledger inside a MongoDB transaction; production credits therefore require a replica set.
