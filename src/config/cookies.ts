import type { CookieSerializeOptions } from '@fastify/cookie';

export const cookieNames = {
  access: 'access_token',
  refresh: 'refresh_token',
  csrf: 'csrf_token',
  oauthState: 'oauth_state',
} as const;
const secure = () => process.env.COOKIE_SECURE === 'true';
const sameSite = (): Exclude<CookieSerializeOptions['sameSite'], undefined> => {
  const value = process.env.COOKIE_SAME_SITE;
  return value === 'strict' || value === 'none' ? value : 'lax';
};
export const authCookieOptions = (maxAge: number): CookieSerializeOptions => ({
  httpOnly: true,
  secure: secure(),
  sameSite: sameSite(),
  path: '/',
  maxAge,
});
export const csrfCookieOptions = (): CookieSerializeOptions => ({
  httpOnly: false,
  secure: secure(),
  sameSite: sameSite(),
  path: '/',
});
export const oauthStateCookieOptions = (): CookieSerializeOptions => ({
  httpOnly: true,
  secure: secure(),
  sameSite: 'lax',
  path: '/api/v1/auth/oauth/google',
  maxAge: 600,
});
export const clearRootCookieOptions: CookieSerializeOptions = { path: '/' };
