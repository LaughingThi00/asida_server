import { mkdir, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
process.env.NODE_ENV ??= 'test';
process.env.APP_ENV ??= 'test';
process.env.PORT ??= '4000';
process.env.WEB_URL ??= 'http://localhost:3000';
process.env.API_URL ??= 'http://localhost:4000';
process.env.CORS_ORIGINS ??= 'http://localhost:3000';
process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/openapi';
process.env.REDIS_URL ??= 'redis://127.0.0.1:6379';
process.env.CONFIG_MASTER_KEY ??= 'openapi-only-key-openapi-only-key';
process.env.ACCESS_TOKEN_SECRET ??= 'openapi-access-secret-openapi-access';
process.env.REFRESH_TOKEN_SECRET ??= 'openapi-refresh-secret-openapi-refresh';
process.env.OPENAPI_GENERATION = 'true';
execSync('corepack yarn build', { stdio: 'inherit' });
const builtApplicationUrl = new URL('../dist/main.js', import.meta.url);
const { createApplication } = (await import(
  builtApplicationUrl.href
)) as typeof import('../src/main.js');
const { app, doc } = await createApplication();
await mkdir('openapi', { recursive: true });
await writeFile('openapi/openapi.json', `${JSON.stringify(doc, null, 2)}\n`);
await app.close();
