import { Body, Controller, Patch, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { AuthGuard } from './auth.guard.js';
import { CsrfGuard } from './csrf.guard.js';
import { UpdateProfileDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { User } from '../../contracts/web-contract.dto.js';

@ApiTags('users')
@Controller('users')
@UseGuards(AuthGuard)
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Patch('me')
  @ApiOkResponse({ type: User })
  @UseGuards(CsrfGuard)
  update(@Principal() principal: AuthenticatedPrincipal, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(principal.userId, dto);
  }
}
