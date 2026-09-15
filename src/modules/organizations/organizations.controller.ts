import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { AuthenticatedPrincipal, Principal } from '../../common/request-context.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { CsrfGuard } from '../auth/csrf.guard.js';
import { OrganizationsService } from './organizations.service.js';
class CreateOrganizationDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
}
@ApiTags('organizations')
@Controller('organizations')
@UseGuards(AuthGuard)
export class OrganizationsController {
  constructor(private orgs: OrganizationsService) {}
  @Get() list(@Principal() p: AuthenticatedPrincipal) {
    return this.orgs.list(p.userId);
  }
  @Post() @UseGuards(CsrfGuard) create(
    @Principal() p: AuthenticatedPrincipal,
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.orgs.create(p.userId, dto.name);
  }
}
