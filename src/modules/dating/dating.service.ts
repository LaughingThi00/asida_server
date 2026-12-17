import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { FastifyReply } from 'fastify';
import type { MultipartFile } from '@fastify/multipart';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { ConfigManagerService } from '../config-manager/config-manager.service.js';
import { MailService } from '../mail/mail.service.js';
import { MediaService } from '../media/media.service.js';
import { PaymentOrder, PaymentStatus } from '../payments/payment.schema.js';
import type { PaymentOrderDocument } from '../payments/payment.schema.js';
import { PaymentsService } from '../payments/payments.service.js';
import {
  CONSENT_VERSION,
  DEFAULT_MATCHING_FEE_VND,
  FEE_CONFIG_KEY,
  MATCHABLE_STATUSES,
  MAX_MATCHING_FEE_VND,
  MIN_AGE,
  MIN_MATCHING_FEE_VND,
  Origin,
  PAYMENT_PURPOSE,
  PHOTO_MIMES,
  PHOTO_PURPOSE,
  PHOTO_SLOTS,
  PROVINCES,
  PROVINCE_CODES,
  SubmissionStatus,
} from './dating.constants.js';
import type { ProfileDto, UpdateSubmissionDto } from './dating.dto.js';
import { adminNewSubmissionMail, matchMail, receivedMail } from './dating.mail.js';
import {
  DatingMatch,
  DatingSubmission,
  type DatingSubmissionDocument,
} from './dating.schema.js';

const PAGE_SIZE = 25;
const escapeRegex = (value: string) => value.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
type MatchMailPerson = {
  email?: string;
  locale: string;
  nickname?: string;
  gender?: string;
  birthYear?: number;
  province?: string;
  bio?: string;
  phone?: string;
};

@Injectable()
export class DatingService implements OnModuleInit {
  constructor(
    @InjectModel(DatingSubmission.name) private readonly subs: Model<DatingSubmission>,
    @InjectModel(DatingMatch.name) private readonly matches: Model<DatingMatch>,
    @InjectModel(PaymentOrder.name) private readonly orders: Model<PaymentOrder>,
    private readonly payments: PaymentsService,
    private readonly media: MediaService,
    private readonly config: ConfigManagerService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    this.payments.registerPaidHandler(PAYMENT_PURPOSE, (order) => this.onPaid(order));
  }

  // ---------- settings ----------
  async fee(): Promise<number> {
    const raw = await this.config.get(FEE_CONFIG_KEY);
    const value = Number.parseInt(raw ?? '', 10);
    return Number.isSafeInteger(value) &&
      value >= MIN_MATCHING_FEE_VND &&
      value <= MAX_MATCHING_FEE_VND
      ? value
      : DEFAULT_MATCHING_FEE_VND;
  }
  async setFee(actorId: string, matchingFeeVnd: number, reason: string) {
    if (matchingFeeVnd < MIN_MATCHING_FEE_VND || matchingFeeVnd > MAX_MATCHING_FEE_VND)
      throw new BadRequestException('Fee is out of range');
    const before = await this.fee();
    await this.config.set(FEE_CONFIG_KEY, String(matchingFeeVnd), actorId);
    await this.audit.append({
      actorId,
      action: 'dating.settings.update',
      targetType: 'runtime_config',
      targetId: FEE_CONFIG_KEY,
      reason,
      metadata: { before, after: matchingFeeVnd },
    });
    return { matchingFeeVnd };
  }
  async meta() {
    return {
      matchingFeeVnd: await this.fee(),
      minAge: MIN_AGE,
      provinces: PROVINCES,
    };
  }

  // ---------- guest flow ----------
  async create(locale: string) {
    const secret = randomBytes(32).toString('base64url');
    const sub = await this.subs.create({ secretHash: sha256(secret), locale });
    return { cookie: `${sub.publicId}.${secret}`, view: await this.guestView(sub) };
  }

  async authenticate(cookie: string | undefined): Promise<DatingSubmissionDocument | null> {
    if (!cookie || cookie.length > 120) return null;
    const dot = cookie.indexOf('.');
    if (dot < 1) return null;
    const id = cookie.slice(0, dot);
    const secret = cookie.slice(dot + 1);
    const sub = await this.subs.findOne({ publicId: id }).select('+secretHash');
    if (!sub) return null;
    const expected = Buffer.from(sub.secretHash);
    const actual = Buffer.from(sha256(secret));
    return expected.length === actual.length && timingSafeEqual(expected, actual) ? sub : null;
  }
  async require(cookie: string | undefined) {
    const sub = await this.authenticate(cookie);
    if (!sub) throw new UnauthorizedException();
    return sub;
  }

  private editable(sub: DatingSubmissionDocument) {
    if (![SubmissionStatus.Draft, SubmissionStatus.PendingPayment].includes(sub.status))
      throw new ConflictException('Submission can no longer be edited');
  }

  async uploadPhoto(sub: DatingSubmissionDocument, slot: number, file: MultipartFile) {
    this.editable(sub);
    if (!(PHOTO_SLOTS as readonly number[]).includes(slot))
      throw new BadRequestException('Invalid photo slot');
    const uploaded = await this.media.uploadOwned(sub.publicId, PHOTO_PURPOSE, file, PHOTO_MIMES);
    const previous = sub.photos.find((photo) => photo.slot === slot);
    await this.subs.updateOne({ _id: sub._id }, { $pull: { photos: { slot } } });
    await this.subs.updateOne(
      { _id: sub._id },
      { $push: { photos: { slot, mediaId: uploaded.mediaId } } },
    );
    if (previous) await this.media.removeOwned(sub.publicId, previous.mediaId);
    return this.guestView(await this.reload(sub.publicId));
  }

  async streamPhoto(
    sub: DatingSubmissionDocument,
    mediaId: string,
    range: string | undefined,
    reply: FastifyReply,
  ) {
    if (!sub.photos.some((photo) => photo.mediaId === mediaId)) throw new NotFoundException();
    return this.media.streamOwned(sub.publicId, mediaId, range, reply);
  }

  async saveProfile(sub: DatingSubmissionDocument, dto: ProfileDto) {
    this.editable(sub);
    const year = new Date().getFullYear();
    if (dto.birthYear > year - MIN_AGE || dto.birthYear < year - 100)
      throw new BadRequestException(`You must be at least ${MIN_AGE} years old`);
    if (!PROVINCE_CODES.has(dto.province)) throw new BadRequestException('Unknown province');
    const bio = dto.bio.trim();
    if (bio.length < 1) throw new BadRequestException('Bio is required');
    await this.subs.updateOne(
      { _id: sub._id },
      {
        $set: {
          status: SubmissionStatus.Draft,
          locale: dto.locale,
          origin: dto.origin,
          fullName: dto.fullName.trim(),
          gender: dto.gender,
          seeking: dto.seeking,
          nickname: dto.nickname.trim(),
          birthYear: dto.birthYear,
          province: dto.province,
          bio,
          needsFinancialBackground: dto.needsFinancialBackground,
          intimacy: dto.intimacy,
          email: dto.email,
          ...(dto.phone ? { phone: dto.phone.trim() } : {}),
        },
        $unset: { consentAt: 1, consentVersion: 1, ...(dto.phone ? {} : { phone: 1 }) },
      },
    );
    return this.guestView(await this.reload(sub.publicId));
  }

  private complete(sub: DatingSubmissionDocument): boolean {
    return Boolean(
      sub.origin &&
      sub.fullName &&
      sub.gender &&
      sub.seeking &&
      sub.nickname &&
      sub.birthYear &&
      sub.province &&
      sub.bio &&
      sub.intimacy &&
      sub.email &&
      sub.needsFinancialBackground !== undefined &&
      PHOTO_SLOTS.every((slot) => sub.photos.some((photo) => photo.slot === slot)),
    );
  }

  async confirm(sub: DatingSubmissionDocument) {
    if (sub.status === SubmissionStatus.PendingPayment) return this.guestView(sub);
    this.editable(sub);
    if (!this.complete(sub)) throw new BadRequestException('Profile or photos are incomplete');
    await this.subs.updateOne(
      { _id: sub._id },
      {
        $set: {
          status: SubmissionStatus.PendingPayment,
          consentAt: new Date(),
          consentVersion: CONSENT_VERSION,
        },
      },
    );
    return this.guestView(await this.reload(sub.publicId));
  }

  async checkout(sub: DatingSubmissionDocument) {
    if (sub.status !== SubmissionStatus.PendingPayment)
      throw new ConflictException('Confirm the submission before payment');
    const order = await this.payments.createGuestCheckout({
      purpose: PAYMENT_PURPOSE,
      subjectId: sub.publicId,
      amountMinor: await this.fee(),
    });
    await this.subs.updateOne({ _id: sub._id }, { $set: { paymentId: order.paymentId } });
    return this.guestView(await this.reload(sub.publicId));
  }

  qr(sub: DatingSubmissionDocument, reply: FastifyReply) {
    if (!sub.paymentId) throw new NotFoundException();
    return this.payments.guestQr(sub.paymentId, sub.publicId, reply);
  }

  private async reload(publicId: string) {
    const sub = await this.subs.findOne({ publicId });
    if (!sub) throw new NotFoundException();
    return sub;
  }

  async guestView(sub: DatingSubmissionDocument) {
    let current = sub;
    let payment: Record<string, unknown> | null = null;
    if (sub.paymentId) {
      const order = await this.payments.getGuestOrder(sub.paymentId, sub.publicId).catch(() => null);
      if (order) {
        // Self-heal: the order settled but the post-payment hook did not complete.
        if (order.status === PaymentStatus.Paid && current.status !== SubmissionStatus.Paid) {
          await this.onPaid(order);
          current = await this.reload(sub.publicId);
        }
        payment = {
          paymentId: order.publicId,
          status: order.status === PaymentStatus.Paid ? 'succeeded' : order.status,
          amount: order.amountMinor,
          currency: order.currency,
          transferCode: order.applicationReference,
          qrUrl: `${process.env.API_URL}/api/v1/dating/me/payment/qr`,
          expiresAt: order.expiresAt,
        };
      }
    }
    const url = (mediaId: string) => `${process.env.API_URL}/api/v1/dating/me/photos/${mediaId}`;
    return {
      id: current.publicId,
      status: current.status,
      locale: current.locale,
      photos: current.photos.map((photo) => ({ slot: photo.slot, url: url(photo.mediaId) })),
      profile: current.fullName
        ? {
            origin: current.origin,
            fullName: current.fullName,
            gender: current.gender,
            seeking: current.seeking,
            nickname: current.nickname,
            birthYear: current.birthYear,
            province: current.province,
            bio: current.bio,
            needsFinancialBackground: current.needsFinancialBackground,
            intimacy: current.intimacy,
            email: current.email,
            phone: current.phone ?? null,
          }
        : null,
      payment,
    };
  }

  // ---------- payment hook ----------
  async onPaid(order: PaymentOrder | PaymentOrderDocument) {
    if (!order.subjectId) return;
    const transitioned = await this.subs
      .findOneAndUpdate(
        {
          publicId: order.subjectId,
          status: { $in: [SubmissionStatus.Draft, SubmissionStatus.PendingPayment] },
        },
        {
          $set: {
            status: SubmissionStatus.Paid,
            paymentId: order.publicId,
            paidAt: order.paidAt ?? new Date(),
          },
        },
        { returnDocument: 'after' },
      )
      .lean();
    if (!transitioned) return;
    try {
      if (transitioned.email) {
        await this.mail.send({
          to: transitioned.email,
          ...receivedMail(transitioned.locale, transitioned.nickname ?? ''),
        });
      }
      const admin = await this.config.get('SUPPORT_EMAIL');
      if (admin)
        await this.mail.send({
          to: admin,
          ...adminNewSubmissionMail(transitioned.nickname ?? '', transitioned.publicId),
        });
    } catch {
      /* mail is best effort; the admin overview still shows the new profile */
    }
  }

  // ---------- admin ----------
  async overview() {
    const [byStatus, unseen, matches, revenue] = await Promise.all([
      this.subs.aggregate<{ _id: string; count: number }>([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      this.subs.countDocuments({
        status: { $in: MATCHABLE_STATUSES },
        adminSeenAt: { $exists: false },
      }),
      this.matches.countDocuments({}),
      this.orders.aggregate<{ total: number }>([
        { $match: { purpose: PAYMENT_PURPOSE, status: PaymentStatus.Paid } },
        { $group: { _id: null, total: { $sum: '$amountMinor' } } },
      ]),
    ]);
    const counts = Object.fromEntries(byStatus.map((row) => [row._id, row.count]));
    return {
      counts,
      newSubmissions: unseen,
      matches,
      revenueVnd: revenue[0]?.total ?? 0,
      matchingFeeVnd: await this.fee(),
    };
  }

  async list(query: { status?: string; q?: string; page?: string; origin?: string }) {
    const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
    const filter: Record<string, unknown> = {};
    if (query.status && (Object.values(SubmissionStatus) as string[]).includes(query.status))
      filter.status = query.status;
    else filter.status = { $ne: SubmissionStatus.Draft };
    if (query.origin && (Object.values(Origin) as string[]).includes(query.origin))
      filter.origin = query.origin;
    if (query.q) {
      const rx = { $regex: escapeRegex(query.q), $options: 'i' };
      filter.$or = [{ nickname: rx }, { fullName: rx }, { email: rx }];
    }
    const [items, total] = await Promise.all([
      this.subs
        .find(filter)
        .sort({ paidAt: -1, createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      this.subs.countDocuments(filter),
    ]);
    return {
      items: items.map((s) => this.adminSummary(s)),
      page,
      pageSize: PAGE_SIZE,
      total,
    };
  }

  private adminSummary(s: {
    publicId: string;
    status: string;
    origin?: string | undefined;
    fullName?: string | undefined;
    nickname?: string | undefined;
    gender?: string | undefined;
    seeking?: string | undefined;
    birthYear?: number | undefined;
    province?: string | undefined;
    email?: string | undefined;
    photos?: { slot: number; mediaId: string }[] | undefined;
    paidAt?: Date | undefined;
    adminSeenAt?: Date | undefined;
    createdAt?: Date | undefined;
  }) {
    const photos = [...(s.photos ?? [])].sort((a, b) => a.slot - b.slot);
    return {
      id: s.publicId,
      status: s.status,
      origin: s.origin ?? null,
      fullName: s.fullName ?? null,
      nickname: s.nickname ?? null,
      gender: s.gender ?? null,
      seeking: s.seeking ?? null,
      birthYear: s.birthYear ?? null,
      province: s.province ?? null,
      email: s.email ?? null,
      thumb: photos[0] ? this.adminPhotoUrl(s.publicId, photos[0].mediaId) : null,
      paidAt: s.paidAt ?? null,
      createdAt: s.createdAt ?? null,
      isNew:
        [SubmissionStatus.Paid, SubmissionStatus.Approved].includes(s.status as SubmissionStatus) &&
        !s.adminSeenAt,
    };
  }
  private adminPhotoUrl(id: string, mediaId: string) {
    return `${process.env.API_URL}/api/v1/admin/dating/submissions/${id}/photos/${mediaId}`;
  }

  private async findOr404(id: string) {
    const sub = await this.subs.findOne({ publicId: id }).lean();
    if (!sub) throw new NotFoundException();
    return sub;
  }

  async detail(id: string) {
    const s = await this.findOr404(id);
    const order = s.paymentId
      ? await this.orders
          .findOne({ publicId: s.paymentId })
          .select('publicId status amountMinor currency paidAt applicationReference')
          .lean()
      : null;
    const matches = await this.matches.find({ $or: [{ aId: id }, { bId: id }] }).lean();
    return {
      ...this.adminSummary(s),
      locale: s.locale,
      bio: s.bio ?? null,
      phone: s.phone ?? null,
      needsFinancialBackground: s.needsFinancialBackground ?? null,
      intimacy: s.intimacy ?? null,
      consentAt: s.consentAt ?? null,
      consentVersion: s.consentVersion ?? null,
      adminNote: s.adminNote ?? null,
      photos: [...s.photos]
        .sort((a, b) => a.slot - b.slot)
        .map((photo) => ({ slot: photo.slot, url: this.adminPhotoUrl(id, photo.mediaId) })),
      payment: order
        ? {
            paymentId: order.publicId,
            status: order.status,
            amount: order.amountMinor,
            currency: order.currency,
            transferCode: order.applicationReference ?? null,
            paidAt: order.paidAt ?? null,
          }
        : null,
      matchIds: matches.map((m) => m.publicId),
    };
  }

  async markSeen(id: string) {
    await this.subs.updateOne(
      { publicId: id, adminSeenAt: { $exists: false } },
      { $set: { adminSeenAt: new Date() } },
    );
    return { seen: true };
  }

  async review(actorId: string, id: string, dto: UpdateSubmissionDto) {
    const before = await this.findOr404(id);
    if (dto.status) {
      if (![SubmissionStatus.Paid, SubmissionStatus.Approved, SubmissionStatus.Rejected].includes(before.status))
        throw new ConflictException('Only paid profiles can be reviewed');
    }
    await this.subs.updateOne(
      { publicId: id },
      {
        $set: {
          ...(dto.status ? { status: dto.status } : {}),
          ...(dto.adminNote !== undefined ? { adminNote: dto.adminNote } : {}),
          adminSeenAt: before.adminSeenAt ?? new Date(),
        },
      },
    );
    await this.audit.append({
      actorId,
      action: 'dating.submission.review',
      targetType: 'dating_submission',
      targetId: id,
      reason: dto.reason,
      metadata: { before: before.status, after: dto.status ?? before.status },
    });
    return this.detail(id);
  }

  async adminPhoto(id: string, mediaId: string, range: string | undefined, reply: FastifyReply) {
    const s = await this.findOr404(id);
    if (!s.photos.some((photo) => photo.mediaId === mediaId)) throw new NotFoundException();
    return this.media.streamOwned(id, mediaId, range, reply);
  }

  async candidates(id: string) {
    const me = await this.findOr404(id);
    if (!me.origin || !me.gender || !me.seeking) return { items: [] };
    const items = await this.subs
      .find({
        publicId: { $ne: id },
        status: { $in: MATCHABLE_STATUSES },
        origin: me.origin === Origin.Vietnamese ? Origin.Foreigner : Origin.Vietnamese,
        gender: me.seeking,
        seeking: me.gender,
      })
      .sort({ paidAt: 1 })
      .limit(50)
      .lean();
    return { items: items.map((s) => this.adminSummary(s)) };
  }

  async createMatch(actorId: string, aId: string, bId: string, note?: string) {
    if (aId === bId) throw new BadRequestException('Choose two different profiles');
    const [a, b] = await Promise.all([this.findOr404(aId), this.findOr404(bId)]);
    for (const s of [a, b])
      if (!MATCHABLE_STATUSES.includes(s.status))
        throw new BadRequestException('Both profiles must be paid and not rejected');
    if (a.origin === b.origin)
      throw new BadRequestException('A match must pair a Vietnamese member with a foreigner');
    const pairKey = [aId, bId].sort().join(':');
    let match;
    try {
      match = await this.matches.create({
        aId,
        bId,
        pairKey,
        createdBy: actorId,
        ...(note ? { note } : {}),
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ConflictException('These profiles are already matched');
      throw error;
    }
    await this.sendMatchMails(a, b);
    await this.matches.updateOne({ _id: match._id }, { $set: { emailedAt: new Date() } });
    await this.subs.updateMany(
      { publicId: { $in: [aId, bId] } },
      { $set: { status: SubmissionStatus.Matched } },
    );
    await this.audit.append({
      actorId,
      action: 'dating.match.create',
      targetType: 'dating_match',
      targetId: match.publicId,
      metadata: { aId, bId },
    });
    return this.matchView(match.toObject(), a, b);
  }

  private async sendMatchMails(
    a: MatchMailPerson,
    b: MatchMailPerson,
    idempotencySuffix?: string,
  ) {
    const person = (s: MatchMailPerson) => ({
      nickname: s.nickname,
      gender: s.gender,
      birthYear: s.birthYear,
      province: s.province,
      bio: s.bio,
      email: s.email,
      phone: s.phone,
    });
    if (a.email)
      await this.mail.send(
        { to: a.email, ...matchMail(a.locale, person(b)) },
        idempotencySuffix ? `${a.email}:${idempotencySuffix}` : undefined,
      );
    if (b.email)
      await this.mail.send(
        { to: b.email, ...matchMail(b.locale, person(a)) },
        idempotencySuffix ? `${b.email}:${idempotencySuffix}` : undefined,
      );
  }

  async resendMatch(actorId: string, matchId: string) {
    const match = await this.matches.findOne({ publicId: matchId }).lean();
    if (!match) throw new NotFoundException();
    const [a, b] = await Promise.all([this.findOr404(match.aId), this.findOr404(match.bId)]);
    await this.sendMatchMails(a, b, `${matchId}:resend:${Date.now()}`);
    await this.matches.updateOne({ publicId: matchId }, { $set: { emailedAt: new Date() } });
    await this.audit.append({
      actorId,
      action: 'dating.match.resend',
      targetType: 'dating_match',
      targetId: matchId,
    });
    return { resent: true };
  }

  private matchView(
    m: { publicId: string; aId: string; bId: string; emailedAt?: Date | undefined; note?: string | undefined; createdAt?: Date | undefined },
    a: { nickname?: string | undefined; email?: string | undefined },
    b: { nickname?: string | undefined; email?: string | undefined },
  ) {
    return {
      id: m.publicId,
      a: { id: m.aId, nickname: a.nickname ?? null, email: a.email ?? null },
      b: { id: m.bId, nickname: b.nickname ?? null, email: b.email ?? null },
      emailedAt: m.emailedAt ?? null,
      note: m.note ?? null,
      createdAt: m.createdAt ?? null,
    };
  }

  async listMatches(page = 1) {
    const rows = await this.matches
      .find({})
      .sort({ createdAt: -1 })
      .skip((Math.max(1, page) - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean();
    const ids = [...new Set(rows.flatMap((row) => [row.aId, row.bId]))];
    const people = await this.subs
      .find({ publicId: { $in: ids } })
      .select('publicId nickname email')
      .lean();
    const byId = new Map(people.map((p) => [p.publicId, p]));
    return {
      items: rows.map((row) =>
        this.matchView(row, byId.get(row.aId) ?? {}, byId.get(row.bId) ?? {}),
      ),
      page,
      total: await this.matches.countDocuments({}),
    };
  }
}
