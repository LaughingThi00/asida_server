import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Queue, Worker } from 'bullmq';
import type { JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';
import { RedisService } from '../../infrastructure/redis.service.js';

type Processor = (data: Record<string, unknown>) => Promise<void>;

@Injectable()
export class JobsService implements OnApplicationShutdown {
  private readonly queues = new Map<string, Queue>();
  private readonly workers = new Map<string, Worker>();
  private readonly connections: Redis[] = [];

  constructor(private readonly redis: RedisService) {}

  register(name: string, processor: Processor): void {
    if (
      process.env.OPENAPI_GENERATION === 'true' ||
      process.env.NODE_ENV === 'test' ||
      this.queues.has(name)
    )
      return;
    const queueConnection = this.connection();
    const workerConnection = this.connection();
    const queue = new Queue(name, {
      connection: queueConnection,
      prefix: this.redis.key('bull', 'queue'),
    });
    const worker = new Worker(name, (job) => processor(job.data as Record<string, unknown>), {
      connection: workerConnection,
      prefix: this.redis.key('bull', 'queue'),
      concurrency: 5,
    });
    worker.on('failed', (job, error) =>
      console.error(
        JSON.stringify({
          event: 'job.failed',
          queue: name,
          jobId: job?.id,
          attemptsMade: job?.attemptsMade,
          error: error.message,
        }),
      ),
    );
    this.queues.set(name, queue);
    this.workers.set(name, worker);
  }

  async enqueue(
    name: string,
    type: string,
    data: Record<string, unknown>,
    idempotencyValue: string,
    overrides: JobsOptions = {},
  ): Promise<void> {
    const queue = this.queues.get(name);
    if (!queue) {
      if (process.env.NODE_ENV === 'test' || process.env.OPENAPI_GENERATION === 'true') return;
      throw new Error(`Queue ${name} is not registered`);
    }
    const jobId = createHash('sha256').update(`${type}:${idempotencyValue}`).digest('hex');
    await queue.add(type, data, {
      jobId,
      attempts: 5,
      backoff: { type: 'exponential', delay: 1_000 },
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: { age: 7 * 24 * 3600, count: 5000 },
      ...overrides,
    });
  }

  async health(): Promise<Record<string, unknown>> {
    return Object.fromEntries(
      await Promise.all(
        [...this.queues].map(async ([name, queue]) => [
          name,
          await queue.getJobCounts('waiting', 'active', 'delayed', 'failed'),
        ]),
      ),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await Promise.allSettled([...this.workers.values()].map((worker) => worker.close()));
    await Promise.allSettled([...this.queues.values()].map((queue) => queue.close()));
    await Promise.allSettled(this.connections.map((connection) => connection.quit()));
  }

  private connection(): Redis {
    const connection = this.redis.client.duplicate({
      lazyConnect: false,
      enableOfflineQueue: true,
      maxRetriesPerRequest: null,
    });
    this.connections.push(connection);
    return connection;
  }
}
