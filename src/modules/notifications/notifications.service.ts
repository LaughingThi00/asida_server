import { Injectable } from '@nestjs/common';
import type { MessageEvent } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { Observable, Subject, filter, map } from 'rxjs';
import { Notification } from './notification.schema.js';
import { User } from '../users/user.schema.js';

type NotificationPayload = Record<string, unknown> & {
  title?: string;
  body?: string;
  href?: string;
};

@Injectable()
export class NotificationsService {
  private readonly events = new Subject<{ userId: string; data: Record<string, unknown> }>();

  constructor(
    @InjectModel(Notification.name) private readonly notifications: Model<Notification>,
    @InjectModel(User.name) private readonly users: Model<User>,
  ) {}

  async create(
    userId: Types.ObjectId,
    userPublicId: string,
    type: string,
    payload: NotificationPayload,
    sourceKey?: string,
  ) {
    const item = sourceKey
      ? await this.notifications.findOneAndUpdate(
          { sourceKey },
          { $setOnInsert: { userId, type, payload, sourceKey } },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
        )
      : await this.notifications.create({ userId, type, payload });
    if (!item) throw new Error('Notification upsert did not return a document');
    const data = this.view(item);
    this.events.next({ userId: userPublicId, data });
    return data;
  }

  stream(userId: string): Observable<MessageEvent> {
    return this.events.pipe(
      filter((event) => event.userId === userId),
      map((event) => ({
        id: String((event.data as { id?: string }).id ?? ''),
        data: event.data,
        type: 'notification',
      })),
    );
  }

  async list(userId: string, page = 1) {
    const user = await this.users.findOne({ publicId: userId }).lean();
    if (!user) return { items: [], page: 1, total: 0 };
    const safePage = Number.isSafeInteger(page) && page > 0 ? page : 1;
    const [items, total] = await Promise.all([
      this.notifications
        .find({ userId: user._id })
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * 50)
        .limit(50)
        .lean(),
      this.notifications.countDocuments({ userId: user._id }),
    ]);
    return { items: items.map((item) => this.view(item)), page: safePage, total };
  }

  async read(userId: string, id: string, read: boolean) {
    const user = await this.users.findOne({ publicId: userId }).lean();
    if (!user) return null;
    const item = await this.notifications.findOneAndUpdate(
      { publicId: id, userId: user._id },
      read ? { $set: { readAt: new Date() } } : { $unset: { readAt: 1 } },
      { returnDocument: 'after' },
    );
    return item ? this.view(item) : null;
  }

  async preferences(userId: string) {
    const user = await this.users
      .findOne({ publicId: userId })
      .select('notificationPreferences')
      .lean();
    return {
      emailProduct: user?.notificationPreferences?.emailProduct ?? true,
      emailSecurity: true,
      inApp: user?.notificationPreferences?.inApp ?? true,
    };
  }

  async updatePreferences(
    userId: string,
    input: { emailProduct: boolean; emailSecurity: boolean; inApp: boolean },
  ) {
    await this.users.updateOne(
      { publicId: userId },
      {
        $set: {
          notificationPreferences: {
            emailProduct: input.emailProduct,
            emailSecurity: true,
            inApp: input.inApp,
          },
        },
      },
    );
    return { emailProduct: input.emailProduct, emailSecurity: true, inApp: input.inApp };
  }

  private view(item: Notification & { createdAt?: Date }) {
    const payload = item.payload as NotificationPayload;
    return {
      id: item.publicId,
      title: payload.title ?? 'Account update',
      body: payload.body ?? 'Your account has new activity.',
      read: Boolean(item.readAt),
      createdAt: item.createdAt ?? new Date(),
      ...(typeof payload.href === 'string' ? { href: payload.href } : {}),
    };
  }
}
