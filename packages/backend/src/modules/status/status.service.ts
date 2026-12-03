import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { buildReport, LatestCheck, readSince, SlotResult, StatusReport } from './uptime';

/** Reads the probe's checks (table "UptimeCheck", written by supabase/sql/uptime-probe.sql) for the status page. */
@Injectable()
export class StatusService {
  constructor(private prisma: PrismaService) {}

  async report(now = new Date()): Promise<StatusReport> {
    const since = readSince(now);
    // one row per 5-minute period: how many distinct targets passed and failed in it
    const [slots, first, latest] = await Promise.all([
      this.prisma.$queryRaw<{ slot: bigint; passed: number; failed: number }[]>`
        SELECT floor(extract(epoch FROM "checkedAt") / 300)::bigint AS slot, -- 300 s = one period (SLOT_MS)
               (count(DISTINCT target) FILTER (WHERE ok))::int AS passed,
               (count(DISTINCT target) FILTER (WHERE NOT ok))::int AS failed
        FROM "UptimeCheck" WHERE ok IS NOT NULL AND "checkedAt" >= ${since} GROUP BY 1`,
      this.prisma.uptimeCheck.findFirst({ where: { ok: { not: null } }, orderBy: { checkedAt: 'asc' }, select: { checkedAt: true } }),
      this.prisma.$queryRaw<LatestCheck[]>`
        SELECT DISTINCT ON (target) target, "checkedAt", ok FROM "UptimeCheck"
        WHERE ok IS NOT NULL AND "checkedAt" >= ${new Date(now.getTime() - 60 * 60_000)}
        ORDER BY target, "checkedAt" DESC`,
    ]);
    const results = new Map<number, SlotResult>(slots.map((s) => [Number(s.slot), { passed: s.passed, failed: s.failed }]));
    return buildReport({ results, firstCheckAt: first?.checkedAt ?? null, latest, now });
  }
}
