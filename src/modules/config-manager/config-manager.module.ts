import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RuntimeConfig, RuntimeConfigSchema } from './config.schema.js';
import { ConfigManagerService } from './config-manager.service.js';
@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: RuntimeConfig.name, schema: RuntimeConfigSchema }])],
  providers: [ConfigManagerService],
  exports: [ConfigManagerService],
})
export class ConfigManagerModule {}
