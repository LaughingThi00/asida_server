import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { LegalConsent, LegalConsentSchema } from './legal-consent.schema.js';
import { LegalController } from './legal.controller.js';
@Module({
  imports: [
    AuthModule,
    UsersModule,
    MongooseModule.forFeature([{ name: LegalConsent.name, schema: LegalConsentSchema }]),
  ],
  controllers: [LegalController],
})
export class LegalModule {}
