import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PlansService } from './plans.service.js';
import { Plan } from './plan.response.dto.js';
@ApiTags('billing')
@Controller('billing/plans')
export class PlansController {
  constructor(private plans: PlansService) {}
  @Get() @ApiOkResponse({ type: Plan, isArray: true }) catalog() {
    return this.plans.catalog();
  }
}
