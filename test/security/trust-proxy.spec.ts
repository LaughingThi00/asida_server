import { describe, expect, it } from 'vitest';
import { parseTrustProxy } from '../../src/config/trust-proxy.js';

describe('trusted proxy configuration', () => {
  it('keeps proxy trust disabled by default', () => {
    expect(parseTrustProxy('false')).toBe(false);
  });

  it('accepts explicit IP and CIDR allowlists', () => {
    expect(parseTrustProxy('127.0.0.1, 10.0.0.0/8')).toEqual(['127.0.0.1', '10.0.0.0/8']);
  });

  it('rejects numeric hop counts', () => {
    expect(() => parseTrustProxy('1')).toThrow(/no longer accepts hop counts/);
  });
  it.each(['true', 'loopback', '0.0.0.0/0', '::/0', '127.0.0.1/33', '127.0.0.1,'])(
    'rejects unsafe or malformed proxy trust (%s)',
    (value) => expect(() => parseTrustProxy(value)).toThrow('TRUST_PROXY'),
  );
});
