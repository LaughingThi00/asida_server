import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsIP, IsString, Max, Min, validateSync } from 'class-validator';
import { parseTrustProxy } from './trust-proxy.js';

export enum NodeEnvironment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}
export enum AppEnvironment {
  Local = 'local',
  Development = 'development',
  Staging = 'staging',
  Production = 'production',
  Test = 'test',
}

export class BootstrapConfig {
  @IsEnum(NodeEnvironment) NODE_ENV: NodeEnvironment = NodeEnvironment.Development;
  @IsEnum(AppEnvironment) APP_ENV: AppEnvironment = AppEnvironment.Local;
  @IsInt() @Min(1) @Max(65535) PORT = 4000;
  @IsIP() HOST = '127.0.0.1';
  @IsString() WEB_URL!: string;
  @IsString() API_URL!: string;
  @IsString() CORS_ORIGINS!: string;
  @IsString() MONGODB_URI!: string;
  @IsString() REDIS_URL!: string;
  @IsString() CONFIG_MASTER_KEY!: string;
  @IsString() ACCESS_TOKEN_SECRET!: string;
  @IsIn(['true', 'false']) COOKIE_SECURE = 'false';
  @IsIn(['lax', 'strict', 'none']) COOKIE_SAME_SITE = 'lax';
  @IsString() TRUST_PROXY = 'false';
  @IsIn(['enabled', 'disabled']) TURNSTILE_MODE: 'enabled' | 'disabled' = 'disabled';
}

function requireOrigin(value: string, key: string, httpsOnly: boolean): void {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${key} must contain a valid HTTP(S) origin`);
  }
  if (url.origin !== value || !['http:', 'https:'].includes(url.protocol))
    throw new Error(`${key} must contain an exact HTTP(S) origin without a path or credentials`);
  if (httpsOnly && url.protocol !== 'https:')
    throw new Error(`${key} must use HTTPS in production`);
}

export function validateEnvironment(raw: Record<string, unknown>): Record<string, unknown> {
  const config = plainToInstance(
    BootstrapConfig,
    { ...raw, PORT: Number(raw.PORT ?? 4000) },
    { enableImplicitConversion: true },
  );
  const errors = validateSync(config, { skipMissingProperties: false });
  if (errors.length)
    throw new Error(`Invalid bootstrap configuration: ${errors.map((e) => e.property).join(', ')}`);
  const production = config.NODE_ENV === NodeEnvironment.Production;
  requireOrigin(config.WEB_URL, 'WEB_URL', production);
  requireOrigin(config.API_URL, 'API_URL', production);
  for (const origin of config.CORS_ORIGINS.split(',').map((value) => value.trim()))
    requireOrigin(origin, 'CORS_ORIGINS', production);
  parseTrustProxy(config.TRUST_PROXY);
  if (config.COOKIE_SAME_SITE === 'none' && config.COOKIE_SECURE !== 'true')
    throw new Error('COOKIE_SAME_SITE=none requires COOKIE_SECURE=true');
  if (production) {
    if (!raw.APP_ENV || [AppEnvironment.Local, AppEnvironment.Test].includes(config.APP_ENV))
      throw new Error('Set APP_ENV to development, staging or production for production runtime');
    if (config.CONFIG_MASTER_KEY.length < 32)
      throw new Error('CONFIG_MASTER_KEY must be at least 32 characters in production');
    if (config.ACCESS_TOKEN_SECRET.length < 32)
      throw new Error('ACCESS_TOKEN_SECRET must be at least 32 characters in production');
    if (config.COOKIE_SECURE !== 'true')
      throw new Error('COOKIE_SECURE must be true in production');
  }
  if (config.APP_ENV === AppEnvironment.Production) {
    if (!production) throw new Error('APP_ENV=production requires NODE_ENV=production');
    if (config.TURNSTILE_MODE !== 'enabled')
      throw new Error('APP_ENV=production requires TURNSTILE_MODE=enabled');
  }
  return { ...raw, ...config };
}

export const seedableConfigKeys = [
  'PAY2S_WEBHOOK_TOKEN',
  'PAY2S_BANK_BIN',
  'PAY2S_ACCOUNT_NUMBER',
  'PADDLE_API_KEY',
  'PADDLE_WEBHOOK_SECRET',
  'PADDLE_ENVIRONMENT',
  'GCS_PROJECT_ID',
  'GCS_BUCKET',
  'GCS_CREDENTIALS_JSON',
  'TURNSTILE_SECRET_KEY',
  'TURNSTILE_EXPECTED_HOSTNAMES',
  'SMTP_URL',
  'MAIL_FROM',
  'MAIL_PROVIDER',
  'SUPPORT_EMAIL',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'FEATURE_FLAGS_JSON',
  'DATEU_MATCHING_FEE_VND',
] as const;

export const secretConfigKeys = new Set([
  'PAY2S_WEBHOOK_TOKEN',
  'PADDLE_API_KEY',
  'PADDLE_WEBHOOK_SECRET',
  'GCS_CREDENTIALS_JSON',
  'TURNSTILE_SECRET_KEY',
  'SMTP_URL',
  'GOOGLE_CLIENT_SECRET',
]);
