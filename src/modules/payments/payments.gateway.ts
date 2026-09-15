import { Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Redis } from 'ioredis';
import type { Server, Socket } from 'socket.io';
import { cookieNames } from '../../config/cookies.js';
import { RedisService } from '../../infrastructure/redis.service.js';
import { AuthService } from '../auth/auth.service.js';

type PaymentStatusPayload = { paymentId: string; status: string };
type InternalPaymentStatusEvent = { userId: string; payload: PaymentStatusPayload };

@WebSocketGateway({ namespace: '/payments', transports: ['websocket', 'polling'] })
export class PaymentsGateway implements OnModuleInit, OnModuleDestroy {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(PaymentsGateway.name);
  private readonly channel: string;
  private subscriber: Redis | undefined;

  constructor(
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
    private readonly redis: RedisService,
  ) {
    this.channel = this.redis.key('payments', 'status');
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.redis.connect();
      this.subscriber = this.redis.client.duplicate();
      if (this.subscriber.status === 'wait') await this.subscriber.connect();
      await this.subscriber.subscribe(this.channel);
      this.subscriber.on('message', (channel, raw) => {
        if (channel !== this.channel) return;
        const event = this.parse(raw);
        if (event) this.emitLocal(event.userId, event.payload);
      });
    } catch (error) {
      this.logger.warn(
        `Payment realtime Redis subscription unavailable; REST polling remains active: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      this.subscriber?.disconnect();
      this.subscriber = undefined;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.subscriber && this.subscriber.status !== 'end') {
      await this.subscriber.quit().catch(() => this.subscriber?.disconnect());
    }
  }

  async handleConnection(socket: Socket): Promise<void> {
    const cookie = socket.handshake.headers.cookie ?? '';
    const token = cookie
      .split(';')
      .map((value) => value.trim())
      .find((value) => value.startsWith(`${cookieNames.access}=`))
      ?.slice(cookieNames.access.length + 1);
    try {
      if (!token) throw new Error('missing cookie');
      const principal = await this.jwt.verifyAsync<{ userId: string; sessionId: string }>(token, {
        secret: process.env.ACCESS_TOKEN_SECRET!,
      });
      if (!(await this.auth.validateSession(principal.userId, principal.sessionId))) {
        throw new Error('revoked session');
      }
      await socket.join(`user:${principal.userId}`);
    } catch {
      socket.disconnect(true);
    }
  }

  async emit(userId: string, payload: PaymentStatusPayload): Promise<void> {
    try {
      await this.redis.connect();
      await this.redis.client.publish(this.channel, JSON.stringify({ userId, payload }));
    } catch (error) {
      this.logger.warn(
        `Payment realtime publish failed; serving the local instance and relying on REST recovery: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      );
      this.emitLocal(userId, payload);
    }
  }

  private emitLocal(userId: string, payload: PaymentStatusPayload): void {
    this.server?.to(`user:${userId}`).emit('payment.status.changed', payload);
  }

  private parse(raw: string): InternalPaymentStatusEvent | null {
    try {
      const value = JSON.parse(raw) as Partial<InternalPaymentStatusEvent>;
      if (
        typeof value.userId !== 'string' ||
        typeof value.payload?.paymentId !== 'string' ||
        typeof value.payload.status !== 'string'
      ) {
        return null;
      }
      return { userId: value.userId, payload: value.payload as PaymentStatusPayload };
    } catch {
      return null;
    }
  }
}
