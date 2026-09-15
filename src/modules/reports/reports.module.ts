import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { PermissionsGuard } from '../authorization/permissions.guard.js';
import { Report, ReportSchema } from './report.schema.js';
import { ReportsController } from './reports.controller.js';
@Module({
  imports: [
    AuthModule,
    UsersModule,
    MongooseModule.forFeature([{ name: Report.name, schema: ReportSchema }]),
  ],
  controllers: [ReportsController],
  providers: [PermissionsGuard],
})
export class ReportsModule {}
