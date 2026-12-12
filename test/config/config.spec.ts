import { describe, expect, it } from 'vitest';
import { seedableConfigKeys, validateEnvironment } from '../../src/config/config.js';

const production = {
  NODE_ENV: 'production',
  APP_ENV: 'production',
  WEB_URL: 'https://web.example',
  API_URL: 'https://api.example',
  CORS_ORIGINS: 'https://web.example',
  MONGODB_URI: 'mongodb://127.0.0.1/test',
  REDIS_URL: 'redis://127.0.0.1',
  CONFIG_MASTER_KEY: 'x'.repeat(32),
  ACCESS_TOKEN_SECRET: 'y'.repeat(32),
  COOKIE_SECURE: 'true',
  TURNSTILE_MODE: 'enabled',
};
describe('config boundary', () => {
  it('never seeds bootstrap secrets', () => {
    expect(seedableConfigKeys).not.toContain('MONGODB_URI');
    expect(seedableConfigKeys).not.toContain('REDIS_URL');
    expect(seedableConfigKeys).not.toContain('CONFIG_MASTER_KEY');
    expect(seedableConfigKeys).not.toContain('TURNSTILE_MODE');
  });
  it('defaults to a loopback listener and requires production Turnstile', () => {
    expect(validateEnvironment(production)).toMatchObject({ HOST: '127.0.0.1' });
    expect(() => validateEnvironment({ ...production, TURNSTILE_MODE: 'disabled' })).toThrow(
      'TURNSTILE_MODE=enabled',
    );
  });
  it('rejects HTTP origins and URL credentials in production configuration', () => {
    expect(() =>
      validateEnvironment({ ...production, CORS_ORIGINS: 'http://web.example' }),
    ).toThrow('CORS_ORIGINS must use HTTPS');
    expect(() =>
      validateEnvironment({ ...production, API_URL: 'https://user:password@api.example' }),
    ).toThrow('API_URL must contain an exact HTTP(S) origin');
  });
});
