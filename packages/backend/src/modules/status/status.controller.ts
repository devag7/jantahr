import { Controller, Get, Header } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { StatusService } from './status.service';

/**
 * GET /status: uptime of the hosted service as measured by the 5-minute probe, for the public /status page.
 * Public and cached for a minute; it holds no customer data. A self-hosted install has no probe and reports no data.
 */
@Controller('status')
export class StatusController {
  constructor(private status: StatusService) {}

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @Header('Cache-Control', 'public, max-age=30, s-maxage=60')
  @Get()
  report() {
    return this.status.report();
  }
}
