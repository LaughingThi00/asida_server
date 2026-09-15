import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { User } from '../users/user.schema.js';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service.js';
import { Organization, OrganizationMembership } from './organization.schema.js';
@Injectable()
export class OrganizationsService {
  constructor(
    @InjectModel(Organization.name) private orgs: Model<Organization>,
    @InjectModel(OrganizationMembership.name) private members: Model<OrganizationMembership>,
    @InjectModel(User.name) private users: Model<User>,
    private flags: FeatureFlagsService,
  ) {}
  async create(userId: string, name: string) {
    await this.flags.require('organizations');
    const user = await this.users.findOne({ publicId: userId }).lean();
    if (!user) throw new NotFoundException();
    const org = await this.orgs.create({ name: name.trim(), ownerUserId: user._id });
    await this.members.create({ organizationId: org._id, userId: user._id, role: 'owner' });
    return { id: org.publicId, name: org.name };
  }
  async list(userId: string) {
    await this.flags.require('organizations');
    const user = await this.users.findOne({ publicId: userId }).lean();
    if (!user) return [];
    const memberships = await this.members
      .find({ userId: user._id, status: 'active' })
      .limit(100)
      .lean();
    const orgs = await this.orgs
      .find({ _id: { $in: memberships.map((m) => m.organizationId) }, active: true })
      .limit(100)
      .lean();
    return orgs.map((org) => ({
      id: org.publicId,
      name: org.name,
      role: memberships.find((m) => String(m.organizationId) === String(org._id))?.role,
    }));
  }
  async assertMember(userId: string, orgPublicId: string) {
    await this.flags.require('organizations');
    const user = await this.users.findOne({ publicId: userId }).lean();
    const org = await this.orgs.findOne({ publicId: orgPublicId, active: true }).lean();
    const membership =
      user && org
        ? await this.members
            .findOne({ userId: user._id, organizationId: org._id, status: 'active' })
            .lean()
        : null;
    if (!membership) throw new NotFoundException();
    return { org, membership };
  }
}
