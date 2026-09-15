import { afterEach, describe, expect, it, vi } from 'vitest';
import { TurnstileService } from '../../src/modules/turnstile/turnstile.service.js';
const config = {
  get: vi.fn(async (key: string) => (key === 'TURNSTILE_MODE' ? 'enabled' : undefined)),
  getRequired: vi.fn(async (key: string) =>
    key === 'TURNSTILE_SECRET_KEY' ? 'secret' : 'web.example',
  ),
};
describe('Turnstile', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('checks hostname and action', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ success: true, hostname: 'web.example', action: 'signup' }),
          ),
      ),
    );
    await expect(
      new TurnstileService(config as never).verify('token', 'signup'),
    ).resolves.toBeUndefined();
  });
  it('rejects action mismatch', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ success: true, hostname: 'web.example', action: 'other' })),
      ),
    );
    await expect(new TurnstileService(config as never).verify('token', 'signup')).rejects.toThrow(
      'Turnstile',
    );
  });
});
