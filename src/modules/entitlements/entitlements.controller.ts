import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { EntitlementsService } from './entitlements.service.js';
import { EntitlementSnapshot } from '../../contracts/web-contract.dto.js';

@ApiTags('entitlements')
@Controller('entitlements')
@UseGuards(AuthGuard)
export class EntitlementsController {
  constructor(private readonly entitlements: EntitlementsService) {}

  @Get()
  @ApiOkResponse({ type: EntitlementSnapshot })
  snapshot(@Principal() principal: AuthenticatedPrincipal) {
    return this.entitlements.snapshot(principal.userId);
  }
}
