import { existsSync } from 'node:fs';
import { seedableConfigKeys, validateEnvironment } from '../src/config/config.js';
import { parseTurnstileConfig } from '../src/modules/turnstile/turnstile.config.js';
if (existsSync('.env')) process.loadEnvFile('.env');
validateEnvironment(process.env);
if (process.env.TURNSTILE_MODE === 'enabled')
  parseTurnstileConfig(process.env.TURNSTILE_SECRET_KEY, process.env.TURNSTILE_EXPECTED_HOSTNAMES);
const present = seedableConfigKeys.filter((key) => process.env[key]);
const flags = JSON.parse(process.env.FEATURE_FLAGS_JSON ?? '{}') as Record<string, boolean>;
const missing = [
  ...(flags.pay2s ? ['PAY2S_WEBHOOK_TOKEN', 'PAY2S_BANK_BIN', 'PAY2S_ACCOUNT_NUMBER'] : []),
  ...(flags.paddle ? ['PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET'] : []),
].filter((key) => !process.env[key]);
if (missing.length)
  throw new Error(`Missing enabled-provider configuration: ${missing.join(', ')}`);
console.log(
  JSON.stringify(
    {
      valid: true,
      seedablePresent: present,
      bootstrapExcluded: ['MONGODB_URI', 'REDIS_URL', 'CONFIG_MASTER_KEY'],
    },
    null,
    2,
  ),
);
