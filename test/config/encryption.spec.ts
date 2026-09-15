import { beforeAll, describe, expect, it } from 'vitest';
import { ConfigManagerService } from '../../src/modules/config-manager/config-manager.service.js';
type CryptoBoundary = {
  encrypt(value: string): { value: string; iv: string; authTag: string };
  decrypt(value: string, iv: string, tag: string): string;
};
describe('config encryption', () => {
  beforeAll(() => {
    process.env.CONFIG_MASTER_KEY = 'test-master-key-that-is-long-enough';
  });
  it('round trips with authenticated encryption', () => {
    const service = new ConfigManagerService({} as never, {} as never) as unknown as CryptoBoundary;
    const sealed = service.encrypt('provider-secret');
    expect(sealed.value).not.toContain('provider-secret');
    expect(service.decrypt(sealed.value, sealed.iv, sealed.authTag)).toBe('provider-secret');
  });
  it('rejects ciphertext tampering', () => {
    const service = new ConfigManagerService({} as never, {} as never) as unknown as CryptoBoundary;
    const sealed = service.encrypt('provider-secret');
    const bytes = Buffer.from(sealed.value, 'base64');
    bytes[0] = bytes[0]! ^ 1;
    expect(() => service.decrypt(bytes.toString('base64'), sealed.iv, sealed.authTag)).toThrow();
  });
});
