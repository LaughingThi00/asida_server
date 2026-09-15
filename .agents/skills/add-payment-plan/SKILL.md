---
name: add-payment-plan
description: Add server-owned products, prices, entitlements, and provider mappings without trusting frontend pricing. Use for a plan, billing interval, credit pack, or entitlement change.
---

# Add Payment Plan

1. Define the product separately from provider-specific prices. Use immutable public IDs once referenced by orders or entitlements.
2. Store exact integer minor units, uppercase currency, billing interval, provider, and provider price ID where applicable.
3. Return only available catalog entries from `/api/v1/billing/plans`; keep the existing web contract stable.
4. Provision entitlements idempotently against a payment ID. Treat credits as an append-only ledger, never only a mutable balance.
5. For changed pricing, create a new price and deactivate the old one; do not rewrite historical orders.
6. Test provider mismatch, inactive price, duplicate purchase replay, and entitlement grant behavior.
7. Update `PAYMENTS.md`, seed/runbook material, OpenAPI, and run `$verify-changes`.
