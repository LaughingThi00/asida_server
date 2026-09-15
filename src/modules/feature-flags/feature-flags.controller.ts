import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FeatureFlagsService } from './feature-flags.service.js';
@ApiTags('config')
@Controller('features')
export class FeatureFlagsController {
  constructor(private flags: FeatureFlagsService) {}
  @Get() list() {
    return this.flags.all();
  }
}
