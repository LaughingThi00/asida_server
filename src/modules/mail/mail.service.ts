import { Injectable, OnModuleInit } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import { JobsService } from '../jobs/jobs.service.js';
@Injectable()
export class MailService implements OnModuleInit {
  constructor(
    private config: ConfigManagerService,
    private jobs: JobsService,
  ) {}
  onModuleInit() {
    this.jobs.register('mail', (data) =>
      this.deliver(data as { to: string; subject: string; text: string }),
    );
  }
  async send(input: { to: string; subject: string; text: string }, idempotencyKey?: string) {
    await this.jobs.enqueue(
      'mail',
      'send',
      input,
      idempotencyKey ?? `${input.to}:${input.subject}:${input.text}`,
    );
  }
  private async deliver(input: { to: string; subject: string; text: string }) {
    const provider = (await this.config.get('MAIL_PROVIDER')) ?? 'console';
    if (provider === 'console') {
      if (process.env.NODE_ENV === 'production')
        throw new Error('Console mail provider is forbidden in production');
      console.info(JSON.stringify({ event: 'mail.skipped', provider: 'console' }));
      return;
    }
    if (provider !== 'smtp') throw new Error('Unsupported mail provider');
    const transport = nodemailer.createTransport(await this.config.getRequired('SMTP_URL'));
    await transport.sendMail({ from: await this.config.getRequired('MAIL_FROM'), ...input });
  }
}
