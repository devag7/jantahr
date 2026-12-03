import { Briefcase, CalendarClock, Send, Users } from 'lucide-react';
import { StatCard } from '@/components/common/stat-card';
import { HUE } from '@/lib/hues';
import { cn } from '@/lib/utils';
import type { Applicant, Funnel, Job } from '@/types/recruitment';
import { BOARD_STAGES, STAGE_HUE, STAGE_LABEL } from './recruitment.constants';

/** Four figures recruiters check first: open roles, people in play, interviews ahead and offers waiting on a reply. */
export function RecruitmentSummary({ jobs, applicants }: { jobs: Job[]; applicants: Applicant[] }) {
  const now = Date.now();
  const open = jobs.filter((j) => j.status === 'OPEN');
  const active = applicants.filter((a) => a.stage !== 'HIRED' && a.stage !== 'REJECTED');
  const upcoming = applicants.flatMap((a) => a.interviews).filter((i) => i.status === 'SCHEDULED' && Date.parse(i.scheduledAt) >= now);
  const offersOut = applicants.flatMap((a) => a.offers).filter((o) => o.status === 'SENT');
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard label="Open roles" value={open.length} hint={`${open.reduce((n, j) => n + j.vacancies, 0)} vacancies`} icon={Briefcase} />
      <StatCard label="Candidates in play" value={active.length} hint="Not yet hired or rejected" icon={Users} />
      <StatCard label="Interviews ahead" value={upcoming.length} hint="Scheduled from today" icon={CalendarClock} />
      <StatCard label="Offers out" value={offersOut.length} hint="Waiting on a reply" icon={Send} />
    </div>
  );
}

/**
 * The funnel as one bar: a segment per stage, sized by how many people are in it, with the counts in a legend
 * underneath (the bar is decoration for sighted users; the legend carries the numbers for everyone).
 */
export function FunnelBar({ funnel }: { funnel: Funnel }) {
  const total = BOARD_STAGES.reduce((n, s) => n + funnel[s], 0);
  return (
    <div className="rounded-lg border bg-card px-5 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-caption font-semibold">Hiring funnel</p>
        <p className="text-fine text-muted-foreground">{total} in pipeline{funnel.REJECTED ? ` · ${funnel.REJECTED} rejected` : ''}</p>
      </div>
      <div className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {total > 0 && BOARD_STAGES.map((s) => funnel[s] > 0 && <div key={s} className={cn('h-full first:rounded-l-full last:rounded-r-full', HUE[STAGE_HUE[s as keyof typeof STAGE_HUE]].fill)} style={{ flexGrow: funnel[s] }} />)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-fine">
        {BOARD_STAGES.map((s) => (
          <li key={s} className="flex items-center gap-1.5"><span className={cn('h-2 w-2 rounded-full', HUE[STAGE_HUE[s as keyof typeof STAGE_HUE]].fill)} aria-hidden /><span className="text-muted-foreground">{STAGE_LABEL[s]}</span><span className="font-semibold tabular-nums">{funnel[s]}</span></li>
        ))}
      </ul>
    </div>
  );
}
