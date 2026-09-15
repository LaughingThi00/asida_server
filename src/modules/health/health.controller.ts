import { Controller, Get, ServiceUnavailableException, VERSION_NEUTRAL } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { RedisService } from '../../infrastructure/redis.service.js';
import { SkipRateLimit } from '../rate-limit/rate-limit.guard.js';
@SkipRateLimit()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(
    @InjectConnection() private readonly mongo: Connection,
    private readonly redis: RedisService,
  ) {}
  @Get('live') live() {
    return { status: 'ok' };
  }
  @Get('ready') async ready() {
    const mongo = this.mongo.readyState === 1;
    let redis = false;
    try {
      await this.redis.connect();
      redis = (await this.redis.client.ping()) === 'PONG';
    } catch {}
    if (!mongo || !redis)
      throw new ServiceUnavailableException({ status: 'not_ready', mongo, redis });
    return { status: 'ready', mongo, redis };
  }
}
