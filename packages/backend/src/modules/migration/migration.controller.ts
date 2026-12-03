import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ADMIN_ROLES, AuthUser } from '../../common/types';
import { GreythrMigrationService } from './greythr-migration.service';
import { GreythrImportDto, GreythrPreviewDto } from './migration.dto';

/** Import from greytHR: Super Admin and HR Admin only, always into the signed-in admin's own company. */
@Controller('migration/greythr')
export class MigrationController {
  constructor(private service: GreythrMigrationService) {}

  /** Dry-run: reads the files, maps the columns and checks every row. Writes nothing. */
  @Roles(...ADMIN_ROLES)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @HttpCode(200)
  @Post('preview')
  preview(@CurrentUser() user: AuthUser, @Body() dto: GreythrPreviewDto) {
    return this.service.preview(user, dto);
  }

  /** Runs one batch of the plan the preview showed; the client repeats it until `done`. Safe to repeat. */
  @Roles(...ADMIN_ROLES)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @HttpCode(200)
  @Post('import')
  import(@CurrentUser() user: AuthUser, @Body() dto: GreythrImportDto) {
    return this.service.import(user, dto);
  }
}
