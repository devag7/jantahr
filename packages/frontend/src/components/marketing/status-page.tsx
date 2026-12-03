import Link from 'next/link';
import { MarketingNav } from '@/components/marketing/marketing-nav';
import { INLINE_LINK } from '@/components/marketing/legal-page';
import { INCIDENTS, TARGET_LABELS } from '@/components/marketing/status.constants';
import { formatDate, formatDateTime } from '@/lib/format';
import { SLA_TARGET, dayTone, formatMinutes, formatPct, type DayTally, type PeriodTally, type StatusReport } from '@/lib/status';
import { cn } from '@/lib/utils';

const IST_OFFSET_MS = 330 * 60_000;
/** 04 Dec 2026 for an instant, read in India time. */
const istDay = (iso: string) => formatDate(new Date(new Date(iso).getTime() + IST_OFFSET_MS));
const istTime = (iso: string) => `${formatDateTime(iso)} IST`;

// The bars are a chart (like the attendance calendar), so they are filled with the status colours; the text is not.
const TONE: Record<ReturnType<typeof dayTone>, { bar: string; label: string }> = {
  up: { bar: 'bg-success', label: 'Every check passed' },
  minor: { bar: 'bg-warning', label: 'Some downtime, 99% or more up' },
  major: { bar: 'bg-destructive', label: 'Below 99% up' },
  gap: { bar: 'bg-muted-foreground/40', label: 'No downtime recorded, some periods without data' },
};

type Headline = { title: string; text: string; tone: 'success' | 'destructive' | 'muted' };

function headline(report: StatusReport | null): Headline {
  if (!report) return { tone: 'muted', title: 'Status figures are unavailable right now.', text: 'This page could not read the check results from the JantaHR API. The API itself may be down; try again in a minute.' };
  if (!report.measuredSince) return { tone: 'muted', title: 'Measuring has not started yet.', text: 'The 5-minute checks have not recorded a result yet. This page shows figures from the first recorded check onwards and nothing before it.' };
  const { state, checkedAt } = report.current;
  if (state === 'up') return { tone: 'success', title: 'JantaHR is up.', text: `The web app and the API passed their latest checks${checkedAt ? ` at ${istTime(checkedAt)}` : ''}.` };
  if (state === 'down') return { tone: 'destructive', title: 'JantaHR has a problem.', text: `At least one of the latest checks failed${checkedAt ? ` (${istTime(checkedAt)})` : ''}. The list below shows which.` };
  return { tone: 'muted', title: 'No recent check results.', text: 'No check has recorded a result in the last 15 minutes, so this page cannot say whether JantaHR is up. A gap like this usually means the checks themselves are not running.' };
}

const TEXT_TONE = { success: 'text-success', destructive: 'text-destructive', muted: 'text-muted-foreground' } as const;

function Dot({ tone }: { tone: keyof typeof TEXT_TONE }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', tone === 'success' ? 'bg-success' : tone === 'destructive' ? 'bg-destructive' : 'bg-muted-foreground/60')} />;
}

function Minutes({ tally, slot }: { tally: { down: number; unknown: number }; slot: number }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-caption">
      <dt className="text-muted-foreground">Down</dt><dd className="text-right tabular-nums">{formatMinutes(tally.down * slot)}</dd>
      <dt className="text-muted-foreground">No data</dt><dd className="text-right tabular-nums">{formatMinutes(tally.unknown * slot)}</dd>
    </dl>
  );
}

function MonthCard({ month, slot, current }: { month: PeriodTally; slot: number; current: boolean }) {
  const start = new Date(Date.parse(month.from) + IST_OFFSET_MS); // a whole month starts at 00:00 IST on the 1st
  const fromMonthStart = start.getUTCDate() === 1 && start.getUTCHours() === 0 && start.getUTCMinutes() === 0;
  return (
    <div className="rounded-lg border bg-card p-6">
      <p className="text-caption-strong">{month.label}{current ? ' so far' : ''}</p>
      <p className="mt-2 text-display font-semibold tabular-nums">{formatPct(month.uptimePct)}</p>
      <p className="mt-1 text-caption text-muted-foreground">
        {fromMonthStart ? (current ? `Up to ${istTime(month.to)}.` : 'The whole month was measured.') : `Measured from ${istTime(month.from)}${current ? ` to ${istTime(month.to)}` : ''}.`}
      </p>
      <Minutes tally={month} slot={slot} />
    </div>
  );
}

function dayLabel(d: DayTally, slot: number) {
  return `${formatDate(d.date)}: ${formatPct(d.uptimePct)} up, ${formatMinutes(d.down * slot)} down, ${formatMinutes(d.unknown * slot)} without data`;
}

function DailyBars({ days, slot }: { days: DayTally[]; slot: number }) {
  return (
    <>
      {/* A picture of the table below (Daily figures), which carries the same numbers for screen readers and agents.
          Phones show the latest 30 days; wider screens up to 90. */}
      <div aria-hidden="true">
        <div className="mt-6 flex h-12 items-stretch gap-[2px]">
          {days.map((d, i) => (
            <span key={d.date} title={dayLabel(d, slot)} className={cn('max-w-6 flex-1 rounded-[2px]', TONE[dayTone(d)].bar, i < days.length - 30 && 'hidden sm:block')} />
          ))}
        </div>
        <div className="mt-2 flex justify-between text-fine text-muted-foreground">
          <span className="sm:hidden">{formatDate(days[Math.max(0, days.length - 30)].date)}</span>
          <span className="hidden sm:inline">{formatDate(days[0].date)}</span>
          <span>Today</span>
        </div>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-caption text-secondary-foreground">
        {Object.values(TONE).map((t) => <li key={t.label} className="flex items-center gap-2"><span aria-hidden className={cn('inline-block size-3 rounded-[2px]', t.bar)} />{t.label}</li>)}
      </ul>
    </>
  );
}

function DailyTable({ days, slot }: { days: DayTally[]; slot: number }) {
  return (
    <details className="mt-6 rounded-lg border bg-card">
      <summary className="cursor-pointer px-5 py-3 text-caption-strong">Daily figures</summary>
      <div className="overflow-x-auto px-5 pb-4">
        <table className="w-full text-caption tabular-nums">
          <caption className="sr-only">Uptime, downtime and periods without data each day, newest first</caption>
          <thead><tr className="text-left text-muted-foreground"><th scope="col" className="py-2 font-normal">Day (IST)</th><th scope="col" className="py-2 text-right font-normal">Uptime</th><th scope="col" className="py-2 text-right font-normal">Down</th><th scope="col" className="py-2 text-right font-normal">No data</th></tr></thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.date} className="border-t">
                <th scope="row" className="py-2 text-left font-normal">{formatDate(d.date)}</th>
                <td className="py-2 text-right">{formatPct(d.uptimePct)}</td>
                <td className="py-2 text-right">{formatMinutes(d.down * slot)}</td>
                <td className="py-2 text-right">{formatMinutes(d.unknown * slot)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const H2 = 'text-tagline font-semibold';
const PROSE = 'mt-3 text-body text-secondary-foreground';

/** /status: live state, this month's and each day's uptime, incidents, and how it is measured. */
export function StatusPage({ report }: { report: StatusReport | null }) {
  const head = headline(report);
  const slot = report?.slotMinutes ?? 5;
  const since = report?.measuredSince ? istDay(report.measuredSince) : null;
  return (
    <>
      <MarketingNav title="Status" />
      <main className="bg-background px-4 pb-24 pt-12 sm:pt-16">
        <div className="mx-auto max-w-[860px]">
          <section aria-labelledby="status-now">
            <h1 className="text-caption-strong text-muted-foreground">JantaHR Cloud status</h1>
            <p id="status-now" className="mt-2 flex items-center gap-3 text-display-sm font-semibold sm:text-display">
              <Dot tone={head.tone} /><span>{head.title}</span>
            </p>
            <p className="mt-4 max-w-[64ch] text-body text-secondary-foreground">{head.text}</p>
            {report && report.current.checks.length > 0 && (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {report.current.checks.map((c) => {
                  const tone = c.stale ? 'muted' : c.ok ? 'success' : 'destructive';
                  return (
                    <li key={c.target} className="flex items-center gap-3 rounded-lg border bg-card px-5 py-4">
                      <Dot tone={tone} />
                      <span className="min-w-0">
                        <span className="block text-body-strong">{TARGET_LABELS[c.target] ?? c.target}</span>
                        <span className={cn('block text-caption', TEXT_TONE[tone])}>
                          {c.stale ? `No result since ${istTime(c.checkedAt)}` : `${c.ok ? 'Passed' : 'Failed'} at ${istTime(c.checkedAt)}`}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {report?.month && (
            <section aria-labelledby="status-month" className="mt-16">
              <h2 id="status-month" className={H2}>Monthly uptime</h2>
              <p className={PROSE}>The share of 5-minute periods in which every check passed. Periods without a result count against it.</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <MonthCard month={report.month} slot={slot} current />
                {report.previousMonth && <MonthCard month={report.previousMonth} slot={slot} current={false} />}
              </div>
            </section>
          )}

          {report && report.days.length > 0 && (
            <section aria-labelledby="status-days" className="mt-16">
              <h2 id="status-days" className={H2}>Each day</h2>
              <p className={PROSE}>One bar per day in India time, from {since}. Results are kept for 120 days, and nothing is shown for any time before the first recorded check.</p>
              <DailyBars days={report.days} slot={slot} />
              <DailyTable days={report.days} slot={slot} />
            </section>
          )}

          <section aria-labelledby="status-incidents" className="mt-16">
            <h2 id="status-incidents" className={H2}>Incidents</h2>
            {INCIDENTS.length === 0 ? (
              <p className={PROSE}>No incidents have been reported{since ? ` since ${since}` : ''}. Every failed or missing check still appears in the figures above, whether or not it is written up here.</p>
            ) : (
              <ol className="mt-4 space-y-4">
                {INCIDENTS.map((x) => (
                  <li key={`${x.date}-${x.title}`} className="rounded-lg border bg-card p-5">
                    <p className="text-caption text-muted-foreground">{formatDate(x.date)} · {formatMinutes(x.minutes)}</p>
                    <p className="mt-1 text-body-strong">{x.title}</p>
                    <p className="mt-2 text-body text-secondary-foreground">{x.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section aria-labelledby="status-method" className="mt-16 max-w-[70ch]">
            <h2 id="status-method" className={H2}>How it is measured</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-body text-secondary-foreground marker:text-muted-foreground">
              <li>Every 5 minutes, a scheduled job in our database (Supabase, Mumbai) requests two addresses: <code className="text-caption">/api/health</code>, which answers only when the API can query the database, and the web app&rsquo;s home page.</li>
              <li>A check passes when the answer is a success (HTTP 2xx) within 20 seconds. A 5-minute period counts as up when both checks pass, and as down when either fails.</li>
              <li>Because the job runs inside Supabase, it cannot record an outage of Supabase itself. Periods with no result are shown as &ldquo;no data&rdquo; and count against uptime; they are never counted as up.</li>
              <li>Uptime is the number of periods up divided by all periods measured. The period in progress is counted once it ends. Days and months follow India time.</li>
              <li>{since ? `Figures on this page start on ${since}. ` : ''}No figures are shown for any time before the first recorded check, and individual check results are kept for 120 days.</li>
              <li>The checks come from one place, Supabase&rsquo;s Mumbai region. They show whether JantaHR answers there, not how it reaches every network in India.</li>
            </ul>
          </section>

          <section aria-labelledby="status-promise" className="mt-16 max-w-[70ch]">
            <h2 id="status-promise" className={H2}>What is promised</h2>
            <p className={PROSE}>
              The Enterprise plan comes with a {SLA_TARGET}% monthly uptime commitment and service credits when a month falls short, measured by these checks: see the <Link href="/legal/sla" className={INLINE_LINK}>service level agreement</Link>.
              The Free, Standard and Professional plans see the same live figures, but no uptime is promised on them.
            </p>
          </section>
        </div>
      </main>
    </>
  );
}
