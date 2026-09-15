import { plainToInstance } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsString, IsUrl, Min, validateSync } from 'class-validator';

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
  @IsInt() @Min(1) PORT = 4000;
  @IsUrl({ require_tld: false }) WEB_URL!: string;
  @IsUrl({ require_tld: false }) API_URL!: string;
  @IsString() CORS_ORIGINS!: string;
  @IsString() MONGODB_URI!: string;
  @IsString() REDIS_URL!: string;
  @IsString() CONFIG_MASTER_KEY!: string;
  @IsString() ACCESS_TOKEN_SECRET!: string;
  @IsString() REFRESH_TOKEN_SECRET!: string;
  @IsIn(['true', 'false']) COOKIE_SECURE = 'false';
  @IsIn(['lax', 'strict', 'none']) COOKIE_SAME_SITE = 'lax';
  @IsString() TRUST_PROXY = 'false';
}

export function validateEnvironment(raw: Record<string, unknown>): Record<string, unknown> {
  const config = plainToInstance(
    BootstrapConfig,
    { ...raw, PORT: Number(raw.PORT ?? 4000) },
    { enableImplicitConversion: true },
  );
  const errors = validateSync(config, { skipMissingProperties: false });
  if (errors.length)
    throw new Error(
      `Invalid bootstrap configuration: ${errors.map((e) => Object.keys(e.constraints ?? {}).join(',')).join('; ')}`,
    );
  for (const origin of config.CORS_ORIGINS.split(',').map((value) => value.trim())) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid CORS origin: ${origin}`);
    }
    if (parsed.origin !== origin)
      throw new Error(`CORS entry must be an exact origin without a path: ${origin}`);
  }
  if (config.NODE_ENV === NodeEnvironment.Production) {
    if (config.CONFIG_MASTER_KEY.length < 32)
      throw new Error('CONFIG_MASTER_KEY must be at least 32 characters in production');
    if (config.ACCESS_TOKEN_SECRET.length < 32 || config.REFRESH_TOKEN_SECRET.length < 32)
      throw new Error('Authentication secrets must be at least 32 characters in production');
    if (!config.WEB_URL.startsWith('https://') || !config.API_URL.startsWith('https://'))
      throw new Error('WEB_URL and API_URL must use HTTPS in production');
    if (raw.COOKIE_SECURE !== 'true') throw new Error('COOKIE_SECURE must be true in production');
    if (config.CORS_ORIGINS.split(',').some((origin) => origin.trim() === '*'))
      throw new Error('Wildcard CORS origins are forbidden');
  }
  return raw;
}

export const seedableConfigKeys = [
  'PAYMENT_PROVIDER',
  'PAY2S_WEBHOOK_TOKEN',
  'PAY2S_BANK_BIN',
  'PAY2S_ACCOUNT_NUMBER',
  'PADDLE_API_KEY',
  'PADDLE_WEBHOOK_SECRET',
  'PADDLE_ENVIRONMENT',
  'PADDLE_CLIENT_TOKEN',
  'GCS_PROJECT_ID',
  'GCS_BUCKET',
  'GCS_CREDENTIALS_JSON',
  'TURNSTILE_SECRET_KEY',
  'TURNSTILE_EXPECTED_HOSTNAMES',
  'TURNSTILE_MODE',
  'SMTP_URL',
  'MAIL_FROM',
  'MAIL_PROVIDER',
  'SUPPORT_EMAIL',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'SENTRY_DSN',
  'FEATURE_FLAGS_JSON',
] as const;

export const secretConfigKeys = new Set([
  'PAY2S_WEBHOOK_TOKEN',
  'PADDLE_API_KEY',
  'PADDLE_WEBHOOK_SECRET',
  'GCS_CREDENTIALS_JSON',
  'TURNSTILE_SECRET_KEY',
  'SMTP_URL',
  'GOOGLE_CLIENT_SECRET',
  'SENTRY_DSN',
]);
