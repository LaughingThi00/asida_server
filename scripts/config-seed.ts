import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module.js';
import { seedableConfigKeys } from '../src/config/config.js';
import { ConfigManagerService } from '../src/modules/config-manager/config-manager.service.js';
if (existsSync('.env')) process.loadEnvFile('.env');
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
try {
  const config = app.get(ConfigManagerService);
  let count = 0;
  for (const key of seedableConfigKeys) {
    const value = process.env[key];
    if (value !== undefined && value !== '') {
      await config.set(key, value, 'env_seed');
      count += 1;
    }
  }
  console.log(`Seeded ${count} allowlisted configuration values.`);
} finally {
  await app.close();
}
