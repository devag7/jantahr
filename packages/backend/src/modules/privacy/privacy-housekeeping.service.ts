import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { runExclusive } from '../../common/utils/cron-lock';
import { inProcessJobs } from '../../common/utils/jobs-mode';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../common/storage/storage.service';
import { ErasureService } from './erasure.service';

import { errorMessage } from '../../common/utils/errors';
const DAY = 86_400_000;

/** Data minimisation: drop credentials and notifications that no longer serve a purpose and anonymise stale job applicants (the careers page promises 12 months). Statutory employee records are never touched here. */
@Injectable()
export class PrivacyHousekeepingService {
  private readonly logger = new Logger(PrivacyHousekeepingService.name);
  constructor(private prisma: PrismaService, private erasure: ErasureService, private storage: StorageService) {}

  @Cron('45 2 * * *', { timeZone: 'Asia/Kolkata' })
  async nightly() {
    if (!inProcessJobs()) return;
    await this.run().catch((e) => this.logger.error(`housekeeping failed: ${errorMessage(e)}`));
  }

  /** Returns whether this instance ran the sweep; errors reach the caller (timer or HTTP trigger). */
  run(): Promise<boolean> {
    return runExclusive(this.prisma, 'privacy-housekeeping', () => this.sweep());
  }

  async sweep(now = new Date()) {
    const applicants = await this.erasure.purgeApplicants(this.erasure.applicantRetentionMonths);
    // Sessions and reset links live in Supabase Auth, which expires them itself.
    const notes = await this.prisma.notification.deleteMany({ where: { isRead: true, createdAt: { lt: new Date(now.getTime() - 180 * DAY) } } });
    // employee documents left in the bin for 30 days go for good, with their files
    const binned = await this.prisma.employeeDocument.findMany({ where: { deletedAt: { lt: new Date(now.getTime() - 30 * DAY) } }, select: { id: true, fileUrl: true } });
    for (const d of binned) {
      await this.storage.remove(d.fileUrl).catch(() => undefined);
      await this.prisma.employeeDocument.delete({ where: { id: d.id } });
    }
    this.logger.log(`housekeeping: ${notes.count} notifications removed, ${applicants} applicants anonymised, ${binned.length} binned documents purged`);
    return { notifications: notes.count, applicants, documents: binned.length };
  }
}
