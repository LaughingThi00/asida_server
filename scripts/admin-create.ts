import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import * as argon2 from 'argon2';
import type { Model } from 'mongoose';
import { AppModule } from '../src/app.module.js';
import { User } from '../src/modules/users/user.schema.js';

// Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... yarn admin:create
// The credentials are read once from the process environment and never stored in plaintext.
if (existsSync('.env')) process.loadEnvFile('.env');
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters).');
  process.exit(1);
}
const permissions = [
  'dating.read',
  'dating.manage',
  'user.read',
  'payment.read',
  'audit.read',
  'config.manage',
  'system.health.read',
];
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
try {
  const users = app.get<Model<User>>(getModelToken(User.name));
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await users.updateOne(
    { email },
    {
      $set: { passwordHash, roles: ['admin'], permissions, emailVerified: true, status: 'active' },
      $setOnInsert: { displayName: 'Dateu Admin' },
    },
    { upsert: true },
  );
  console.log(`Admin ${email} is ready with ${permissions.length} permissions.`);
} finally {
  await app.close();
}
