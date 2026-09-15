import { describe, expect, it } from 'vitest';
import { seedableConfigKeys } from '../../src/config/config.js';
describe('config boundary', () => {
  it('never seeds bootstrap secrets', () => {
    expect(seedableConfigKeys).not.toContain('MONGODB_URI');
    expect(seedableConfigKeys).not.toContain('REDIS_URL');
    expect(seedableConfigKeys).not.toContain('CONFIG_MASTER_KEY');
  });
});
