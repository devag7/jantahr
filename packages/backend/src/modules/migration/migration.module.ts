import { Module } from '@nestjs/common';
import { CoreHrModule } from '../core-hr/core-hr.module';
import { LeaveModule } from '../leave/leave.module';
import { PayrollModule } from '../payroll/payroll.module';
import { GreythrMigrationService } from './greythr-migration.service';
import { MigrationController } from './migration.controller';

@Module({
  imports: [CoreHrModule, LeaveModule, PayrollModule],
  controllers: [MigrationController],
  providers: [GreythrMigrationService],
})
export class MigrationModule {}
