import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Redis } from 'ioredis';

@Injectable()
export class RedisService implements OnApplicationShutdown {
  readonly client = new Redis(process.env.REDIS_URL!, {
    lazyConnect: true,
    enableOfflineQueue: false,
    connectTimeout: 5_000,
    maxRetriesPerRequest: 1,
    retryStrategy: (times: number) => Math.min(times * 250, 3_000),
  });
  async connect(): Promise<void> {
    if (this.client.status === 'wait') await this.client.connect();
  }
  key(scope: string, id: string): string {
    return `base:${process.env.APP_ENV}:${scope}:${id}`;
  }
  async onApplicationShutdown(): Promise<void> {
    if (this.client.status !== 'end')
      await this.client.quit().catch(() => this.client.disconnect());
  }
}
