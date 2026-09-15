import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '../users/users.module.js';
import { TurnstileModule } from '../turnstile/turnstile.module.js';
import { MailModule } from '../mail/mail.module.js';
import { Session, SessionSchema } from './session.schema.js';
import { AccountToken, AccountTokenSchema } from './account-token.schema.js';
import { OAuthAccount, OAuthAccountSchema } from './oauth-account.schema.js';
import { AuthController } from './auth.controller.js';
import { UsersController } from './users.controller.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guard.js';
import { CsrfGuard } from './csrf.guard.js';
import { GoogleOAuthService } from './google-oauth.service.js';
@Module({
  imports: [
    UsersModule,
    TurnstileModule,
    MailModule,
    JwtModule.register({}),
    MongooseModule.forFeature([
      { name: Session.name, schema: SessionSchema },
      { name: AccountToken.name, schema: AccountTokenSchema },
      { name: OAuthAccount.name, schema: OAuthAccountSchema },
    ]),
  ],
  controllers: [AuthController, UsersController],
  providers: [AuthService, GoogleOAuthService, AuthGuard, CsrfGuard],
  exports: [AuthService, AuthGuard, CsrfGuard, JwtModule],
})
export class AuthModule {}
