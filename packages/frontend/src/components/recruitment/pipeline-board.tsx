import { CalendarClock, Send, Star } from 'lucide-react';
import { UserAvatar } from '@/components/common/user-avatar';
import { formatDate, formatINRCompact } from '@/lib/format';
import { HUE } from '@/lib/hues';
import { cn } from '@/lib/utils';
import type { Applicant } from '@/types/recruitment';
import { ago, BOARD_STAGES, STAGE_HUE, STAGE_LABEL } from './recruitment.constants';

/**
 * Kanban of candidates by stage. Each card leads with the person (initials avatar, name, role) and then the facts a
 * recruiter scans for: next interview, offer status, expected pay, rating and how long ago they applied. Opening a
 * card shows the full record (interviews, offers, hire).
 */
export function PipelineBoard({ applicants, onOpen }: { applicants: Applicant[]; onOpen: (id: string) => void }) {
  const now = Date.now();
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:px-0">
      <div className="grid min-w-[1100px] grid-cols-5 gap-3">
        {BOARD_STAGES.map((stage) => {
          const items = applicants.filter((a) => a.stage === stage);
          const hue = HUE[STAGE_HUE[stage as keyof typeof STAGE_HUE]];
          return (
            <section key={stage} aria-label={`${STAGE_LABEL[stage]}, ${items.length}`} className="flex min-w-0 flex-col rounded-lg bg-muted/60 p-2">
              <header className="flex items-center justify-between px-2 pb-2 pt-1">
                <span className="flex items-center gap-2 text-caption font-semibold"><span className={cn('h-2 w-2 rounded-full', hue.fill)} aria-hidden />{STAGE_LABEL[stage]}</span>
                <span className="min-w-6 rounded-full bg-card px-2 text-center text-fine font-semibold tabular-nums">{items.length}</span>
              </header>
              <ul className="flex flex-1 flex-col gap-2">
                {items.map((a) => {
                  const next = a.interviews.filter((i) => i.status === 'SCHEDULED' && Date.parse(i.scheduledAt) >= now).sort((x, y) => Date.parse(x.scheduledAt) - Date.parse(y.scheduledAt))[0];
                  const offer = a.offers.find((o) => o.status === 'SENT' || o.status === 'ACCEPTED');
                  return (
                    <li key={a.id}>
                      <button onClick={() => onOpen(a.id)} className="w-full rounded-lg border bg-card p-3 text-left transition-[border-color,transform] duration-150 ease-out hover:border-foreground/20 active:scale-[0.98] motion-reduce:transition-none">
                        <span className="flex items-center gap-2.5">
                          <UserAvatar name={a.name} className="h-9 w-9" />
                          <span className="min-w-0">
                            <span className="block truncate text-caption font-semibold">{a.name}</span>
                            <span className="block truncate text-fine text-muted-foreground">{a.jobOpening.title}</span>
                          </span>
                        </span>
                        {(next || offer) && (
                          <span className="mt-2.5 flex flex-wrap gap-1.5">
                            {next && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-fine"><CalendarClock className="h-3 w-3 text-hue-violet" aria-hidden />{next.round} · {formatDate(next.scheduledAt, false)}</span>}
                            {offer && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-fine"><Send className="h-3 w-3 text-hue-teal" aria-hidden />Offer {offer.status === 'ACCEPTED' ? 'accepted' : 'sent'}</span>}
                          </span>
                        )}
                        <span className="mt-2.5 flex items-center justify-between gap-2 text-fine text-muted-foreground">
                          <span className="truncate">{a.expectedCtc ? `Expects ${formatINRCompact(a.expectedCtc)}` : 'Pay not shared'}</span>
                          <span className="flex shrink-0 items-center gap-2">
                            {a.rating ? <span className="flex items-center gap-0.5" aria-label={`Rated ${a.rating} of 5`}><Star className="h-3 w-3 fill-current text-hue-amber" aria-hidden />{a.rating}</span> : null}
                            <span>{ago(a.createdAt)}</span>
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                {items.length === 0 && <li className="flex flex-1 items-center justify-center rounded-lg border border-dashed px-3 py-6 text-center text-fine text-muted-foreground">No one here yet</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
