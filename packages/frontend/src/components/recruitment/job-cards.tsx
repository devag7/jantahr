import { Briefcase, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { EmptyState } from '@/components/common/states';
import { StatusBadge } from '@/components/common/status-badge';
import { formatDate } from '@/lib/format';
import { HUE } from '@/lib/hues';
import { cn } from '@/lib/utils';
import type { Applicant, Job, JobStatus } from '@/types/recruitment';
import { BOARD_STAGES, STAGE_HUE, STAGE_LABEL } from './recruitment.constants';

const JOB_STATUSES: JobStatus[] = ['DRAFT', 'OPEN', 'ON_HOLD', 'CLOSED'];

/**
 * Job openings as cards: the role and where it is, its own small funnel (candidates per stage, from the loaded
 * applicants), and the way into its pipeline. Admins change the status in place.
 */
export function JobCards({ jobs, applicants, canEdit, onStatus, onOpenPipeline }: {
  jobs: Job[]; applicants: Applicant[]; canEdit: boolean; onStatus: (id: string, status: JobStatus) => void; onOpenPipeline: (id: string) => void;
}) {
  if (!jobs.length) return <EmptyState title="No job openings" description="Create a job to publish it on your careers page and start collecting applications." />;
  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {jobs.map((j) => {
        const mine = applicants.filter((a) => a.jobOpeningId === j.id);
        const counts = BOARD_STAGES.map((s) => ({ s, n: mine.filter((a) => a.stage === s).length }));
        const total = counts.reduce((n, c) => n + c.n, 0);
        return (
          <li key={j.id} className="flex flex-col rounded-lg border bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-body font-semibold">{j.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-fine text-muted-foreground">
                  <span className="flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden />{j.location ?? 'Location open'}</span>
                  <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" aria-hidden />{j.employmentType.replace('_', ' ').toLowerCase()}{j.experience ? ` · ${j.experience}` : ''}</span>
                </p>
              </div>
              <StatusBadge status={j.status} />
            </div>
            <div className="mt-4">
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                {total > 0 && counts.map(({ s, n }) => n > 0 && <div key={s} className={cn('h-full', HUE[STAGE_HUE[s as keyof typeof STAGE_HUE]].fill)} style={{ flexGrow: n }} />)}
              </div>
              <p className="mt-2 text-fine text-muted-foreground">
                {j._count.applicants === 0 ? 'No applications yet' : counts.filter((c) => c.n).map((c) => `${c.n} ${STAGE_LABEL[c.s].toLowerCase()}`).join(' · ') || `${j._count.applicants} applications`}
              </p>
            </div>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
              <span className="text-fine text-muted-foreground">{j.vacancies} {j.vacancies === 1 ? 'vacancy' : 'vacancies'}{j.publishedAt ? ` · published ${formatDate(j.publishedAt, false)}` : ''}</span>
              <span className="flex items-center gap-2">
                {canEdit && (
                  <NativeSelect aria-label={`Status of ${j.title}`} className="h-9 w-32 py-0 text-fine" value={j.status} onChange={(e) => onStatus(j.id, e.target.value as JobStatus)}>
                    {JOB_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ').charAt(0) + s.replace('_', ' ').slice(1).toLowerCase()}</option>)}
                  </NativeSelect>
                )}
                <Button size="sm" variant="outline" onClick={() => onOpenPipeline(j.id)}>Pipeline</Button>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
