import { BadGatewayException, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
interface TurnstileResponse {
  success: boolean;
  hostname?: string;
  action?: string;
  'error-codes'?: string[];
}
@Injectable()
export class TurnstileService {
  constructor(private config: ConfigManagerService) {}
  async verify(token: string, expectedAction: string, remoteIp?: string) {
    const mode = await this.config.get('TURNSTILE_MODE');
    if (mode === 'disabled') return;
    if (mode !== 'enabled') throw new ForbiddenException('Turnstile policy is not configured');
    const secret = await this.config.getRequired('TURNSTILE_SECRET_KEY');
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set('remoteip', remoteIp);
    let result: TurnstileResponse;
    try {
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5000),
      });
      result = (await response.json()) as TurnstileResponse;
    } catch {
      throw new BadGatewayException('Turnstile verification unavailable');
    }
    const hostnames = (await this.config.getRequired('TURNSTILE_EXPECTED_HOSTNAMES'))
      .split(',')
      .map((x) => x.trim());
    if (
      !result.success ||
      result.action !== expectedAction ||
      !result.hostname ||
      !hostnames.includes(result.hostname)
    )
      throw new ForbiddenException('Turnstile verification failed');
  }
}
