import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { RedisService } from '../../infrastructure/redis.service.js';
import { RuntimeConfig, RuntimeConfigDocument } from './config.schema.js';
import { secretConfigKeys, seedableConfigKeys } from '../../config/config.js';
import type { Redis } from 'ioredis';

@Injectable()
export class ConfigManagerService implements OnModuleInit, OnModuleDestroy {
  private readonly cache = new Map<string, { value: string; until: number }>();
  private readonly key = createHash('sha256').update(process.env.CONFIG_MASTER_KEY!).digest();
  private subscriber?: Redis;
  constructor(
    @InjectModel(RuntimeConfig.name) private readonly model: Model<RuntimeConfigDocument>,
    private readonly redis: RedisService,
  ) {}
  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'test' && process.env.OPENAPI_GENERATION === 'true') return;
    const subscriber = this.redis.client.duplicate({
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    try {
      await subscriber.connect();
      await subscriber.subscribe(this.redis.key('config', 'invalidate'));
      subscriber.on('message', (_channel, key) => this.cache.delete(key));
      this.subscriber = subscriber;
    } catch (error) {
      subscriber.disconnect();
      if (process.env.NODE_ENV === 'production') throw error;
    }
  }
  async onModuleDestroy(): Promise<void> {
    if (this.subscriber) await this.subscriber.quit().catch(() => this.subscriber?.disconnect());
  }
  async get(key: string): Promise<string | undefined> {
    const hit = this.cache.get(key);
    if (hit && hit.until > Date.now()) return hit.value;
    const doc = await this.model.findOne({ key }).lean().exec();
    if (!doc) {
      const seeded = await this.readSeeded(key);
      return seeded ?? process.env[key];
    }
    const value = doc.encrypted ? this.decrypt(doc.value, doc.iv!, doc.authTag!) : doc.value;
    this.cache.set(key, { value, until: Date.now() + 60_000 });
    return value;
  }
  async getRequired(key: string): Promise<string> {
    const value = await this.get(key);
    if (!value) throw new NotFoundException(`Required configuration ${key} is missing`);
    return value;
  }
  async set(key: string, value: string, actorId: string): Promise<void> {
    if (!(seedableConfigKeys as readonly string[]).includes(key))
      throw new Error(`${key} is not database-manageable`);
    const encrypted = secretConfigKeys.has(key);
    const sealed = encrypted ? this.encrypt(value) : { value };
    await this.model
      .updateOne(
        { key },
        { $set: { ...sealed, encrypted, updatedBy: actorId }, $inc: { version: 1 } },
        { upsert: true },
      )
      .exec();
    this.cache.delete(key);
    try {
      await this.redis.connect();
      await this.redis.client.publish(this.redis.key('config', 'invalidate'), key);
    } catch (error) {
      if (process.env.NODE_ENV === 'production') throw error;
    }
  }
  mask(key: string, value: string): string {
    return secretConfigKeys.has(key) ? `${value.slice(0, 2)}***${value.slice(-2)}` : value;
  }
  /** Values written by `yarn seed:config` into the `configs` collection (`ENC:` + base64 iv|data|tag). */
  private async readSeeded(key: string): Promise<string | undefined> {
    const row = await this.model.db
      .collection<{ key: string; value: string }>('configs')
      .findOne({ key });
    if (!row?.value) return undefined;
    if (!row.value.startsWith('ENC:')) return row.value;
    const secret = process.env.APP_ENCRYPT_SECRET;
    if (!secret) return undefined;
    const raw = Buffer.from(row.value.slice(4), 'base64');
    const decipher = createDecipheriv(
      'aes-256-gcm',
      createHash('sha256').update(secret, 'utf8').digest(),
      raw.subarray(0, 12),
    );
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    const value = Buffer.concat([
      decipher.update(raw.subarray(12, raw.length - 16)),
      decipher.final(),
    ]).toString('utf8');
    this.cache.set(key, { value, until: Date.now() + 60_000 });
    return value;
  }
  private encrypt(plaintext: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const value = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]).toString(
      'base64',
    );
    return {
      value,
      iv: iv.toString('base64'),
      authTag: cipher.getAuthTag().toString('base64'),
      keyVersion: 1,
    };
  }
  private decrypt(value: string, iv: string, tag: string) {
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(value, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  }
}
