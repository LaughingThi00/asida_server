import { isIP } from 'node:net';
import { isFQDN } from 'class-validator';

export const TURNSTILE_TOKEN_MAX_LENGTH = 2048;
export const TURNSTILE_TOKEN_TTL_SECONDS = 300;

export function parseTurnstileConfig(secret: string | undefined, hostnames: string | undefined) {
  const secretKey = secret?.trim();
  if (!secretKey || /^[123]x0+AA$/.test(secretKey))
    throw new Error('TURNSTILE_SECRET_KEY must be a registered widget secret');
  const expectedHostnames = (hostnames ?? '').split(',').map((host) => host.trim().toLowerCase());
  if (expectedHostnames.some((host) => !isIP(host) && !isFQDN(host, { require_tld: false })))
    throw new Error('TURNSTILE_EXPECTED_HOSTNAMES must contain exact hostnames');
  return { secretKey, expectedHostnames };
}
