import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AuditEvent } from './audit.schema.js';
type AuditInput = Omit<AuditEvent, 'metadata'> & { metadata?: Record<string, unknown> };
@Injectable()
export class AuditService {
  constructor(@InjectModel(AuditEvent.name) private events: Model<AuditEvent>) {}
  async append(event: AuditInput) {
    await this.events.create({ ...event, metadata: event.metadata ?? {} });
  }
  async list(limit = 50, before?: Date) {
    return this.events
      .find(before ? { createdAt: { $lt: before } } : {})
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(limit, 1), 100))
      .lean();
  }
}
