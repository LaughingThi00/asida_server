import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { RedisService } from '../../infrastructure/redis.service.js';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import { AuthService } from './auth.service.js';
interface OAuthState {
  verifier: string;
  nonce: string;
  returnPath: string;
}
@Injectable()
export class GoogleOAuthService {
  private jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
  constructor(
    private redis: RedisService,
    private config: ConfigManagerService,
    private auth: AuthService,
  ) {}
  async begin(returnTo?: string) {
    const returnPath = this.safeReturnPath(returnTo);
    await this.redis.connect();
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const nonce = randomBytes(24).toString('base64url');
    await this.redis.client.set(
      this.redis.key('oauth', state),
      JSON.stringify({ verifier, nonce, returnPath } satisfies OAuthState),
      'EX',
      600,
      'NX',
    );
    const clientId = await this.config.getRequired('GOOGLE_CLIENT_ID');
    const redirectUri = `${process.env.API_URL}/api/v1/auth/oauth/google/callback`;
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    return { state, url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` };
  }
  async callback(code: string, state: string, cookieState: string | undefined) {
    if (!cookieState || state !== cookieState)
      throw new UnauthorizedException('OAuth state mismatch');
    await this.redis.connect();
    const raw = await this.redis.client.getdel(this.redis.key('oauth', state));
    if (!raw) throw new UnauthorizedException('OAuth state expired or replayed');
    const saved = JSON.parse(raw) as OAuthState;
    const clientId = await this.config.getRequired('GOOGLE_CLIENT_ID');
    const clientSecret = await this.config.getRequired('GOOGLE_CLIENT_SECRET');
    const redirectUri = `${process.env.API_URL}/api/v1/auth/oauth/google/callback`;
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: saved.verifier,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new UnauthorizedException('OAuth code exchange failed');
    const tokens = (await response.json()) as { id_token?: string };
    if (!tokens.id_token) throw new UnauthorizedException('Google ID token missing');
    const { payload } = await jwtVerify(tokens.id_token, this.jwks, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
    });
    if (
      payload.nonce !== saved.nonce ||
      payload.email_verified !== true ||
      typeof payload.email !== 'string' ||
      typeof payload.sub !== 'string'
    )
      throw new UnauthorizedException('Google identity is invalid');
    const session = await this.auth.loginWithGoogle({
      subject: payload.sub,
      email: payload.email,
      name: typeof payload.name === 'string' ? payload.name : payload.email,
    });
    return { session, returnPath: saved.returnPath };
  }
  private safeReturnPath(value?: string) {
    if (!value) return '/dashboard';
    try {
      const url = new URL(value, process.env.WEB_URL);
      if (url.origin !== new URL(process.env.WEB_URL!).origin)
        throw new ConflictException('Invalid OAuth return URL');
      return `${url.pathname}${url.search}`;
    } catch {
      throw new ConflictException('Invalid OAuth return URL');
    }
  }
}
