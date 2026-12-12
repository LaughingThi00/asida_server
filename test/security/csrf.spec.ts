import { describe, expect, it } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { CsrfGuard } from '../../src/modules/auth/csrf.guard.js';
function context(origin: string, header: string, cookie: string) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: { origin, 'x-csrf-token': header },
        cookies: { csrf_token: cookie },
      }),
    }),
  } as unknown as ExecutionContext;
}
describe('CSRF guard', () => {
  const token = 'T'.repeat(43);
  it('accepts exact origin and token', () => {
    process.env.CORS_ORIGINS = 'https://web.example';
    expect(new CsrfGuard().canActivate(context('https://web.example', token, token))).toBe(true);
  });
  it('rejects an untrusted origin', () => {
    process.env.CORS_ORIGINS = 'https://web.example';
    expect(() =>
      new CsrfGuard().canActivate(context('https://evil.example', token, token)),
    ).toThrow('CSRF');
  });
  it('rejects malformed tokens without attempting an unequal-byte comparison', () => {
    expect(() =>
      new CsrfGuard().canActivate(context('https://web.example', 'é'.repeat(43), token)),
    ).toThrow('CSRF');
  });
});
