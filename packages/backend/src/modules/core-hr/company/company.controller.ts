import { Body, Controller, Delete, Get, Patch, Put, Req, Res, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { StorageService } from '../../../common/storage/storage.service';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { ADMIN_ROLES, AuthUser } from '../../../common/types';
import { INDIAN_STATES } from '../master-data';
import { CompanyLogoDto, CompanyService, LeaveYearDto, UpdateCompanyDto, UpdateModulesDto } from './company.service';

@Controller()
export class CompanyController {
  constructor(private service: CompanyService, private storage: StorageService) {}

  @Get('company')
  get(@CurrentUser() user: AuthUser) {
    return this.service.get(user.companyId);
  }

  @Roles(...ADMIN_ROLES)
  @Get('company/setup-status')
  setupStatus(@CurrentUser() user: AuthUser) {
    return this.service.setupStatus(user.companyId);
  }

  @Roles(...ADMIN_ROLES)
  @Patch('company')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateCompanyDto) {
    return this.service.update(user.companyId, dto);
  }

  @Roles(...ADMIN_ROLES)
  @Get('company/modules')
  modules(@CurrentUser() user: AuthUser) {
    return this.service.modules(user.companyId);
  }

  /** The leave year (January-December or April-March): what a switch would do, and the switch, for the Super Admin. */
  @Roles('SUPER_ADMIN')
  @Get('company/leave-year/preview')
  leaveYearPreview(@CurrentUser() user: AuthUser, @Query() dto: LeaveYearDto) {
    return this.service.leaveYearPreview(user.companyId, dto.startMonth);
  }

  @Roles('SUPER_ADMIN')
  @Put('company/leave-year')
  setLeaveYear(@CurrentUser() user: AuthUser, @Body() dto: LeaveYearDto) {
    return this.service.setLeaveYear(user.companyId, user.userId, dto.startMonth);
  }

  /** Switching modules on and off is for the Super Admin alone. */
  @Roles('SUPER_ADMIN')
  @Put('company/modules')
  setModules(@CurrentUser() user: AuthUser, @Body() dto: UpdateModulesDto) {
    return this.service.setModules(user.companyId, dto.disabled);
  }

  @Roles(...ADMIN_ROLES)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Put('company/logo')
  setLogo(@CurrentUser() user: AuthUser, @Body() dto: CompanyLogoDto) {
    return this.service.setLogo(user.companyId, dto.dataUrl);
  }

  @Roles(...ADMIN_ROLES)
  @Delete('company/logo')
  removeLogo(@CurrentUser() user: AuthUser) {
    return this.service.removeLogo(user.companyId);
  }

  @Get('company/logo')
  async logo(@CurrentUser() user: AuthUser, @Req() req: Request, @Res() res: Response) {
    await this.storage.send(req, res, await this.service.logoKey(user.companyId), 'logo', 'inline');
  }

  // static reference list; the sign-up form needs it before anyone is signed in
  @Public()
  @Get('masters/states')
  states() {
    return INDIAN_STATES;
  }
}
