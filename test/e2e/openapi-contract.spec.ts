import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('generated API contract', () => {
  it('exposes the shared web/server routes and schemas under /api/v1', async () => {
    const document = JSON.parse(
      await readFile(new URL('../../openapi/openapi.json', import.meta.url), 'utf8'),
    ) as { paths: Record<string, unknown>; components: { schemas: Record<string, unknown> } };
    expect(document.paths['/api/v1/auth/session']).toBeDefined();
    expect(document.paths['/api/v1/auth/oauth/google/start']).toBeDefined();
    expect(document.paths['/api/v1/notifications/events']).toBeDefined();
    expect(document.paths['/api/v1/entitlements']).toBeDefined();
    expect(document.paths['/api/v1/billing/plans']).toBeDefined();
    expect(document.paths['/api/v1/payments/checkouts']).toBeDefined();
    expect(document.paths['/api/v1/payments/{paymentId}']).toBeDefined();
    expect(document.paths['/api/v1/webhooks/pay2s']).toBeDefined();
    expect(document.paths['/health/live']).toBeDefined();
    expect(document.components.schemas.Session).toBeDefined();
    expect(document.components.schemas.NotificationPage).toBeDefined();
    expect(document.components.schemas.Plan).toBeDefined();
    expect(document.components.schemas.Payment).toBeDefined();
    expect(document.components.schemas.CheckoutResult).toBeDefined();
  });
});
