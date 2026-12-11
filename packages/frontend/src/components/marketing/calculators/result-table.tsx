import Link from 'next/link';

export interface ResultRow { label: string; value: string; note?: string; strong?: boolean }

/** A calculator's answer: the headline figure, then one row per part, then the step that runs it every month. */
export function ResultTable({ caption, headline, headlineLabel, rows, footnote }: { caption: string; headline: string; headlineLabel: string; rows: ResultRow[]; footnote?: string }) {
  return (
    <div className="rounded-lg border bg-background p-6 sm:p-8" aria-live="polite">
      <p className="text-caption text-secondary-foreground">{headlineLabel}</p>
      <p className="mt-1 text-display-sm font-semibold tabular-nums">{headline}</p>
      <table className="mt-6 w-full text-body">
        <caption className="sr-only">{caption}</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t">
              <th scope="row" className={`py-2.5 pr-4 text-left align-top ${r.strong ? 'font-semibold' : 'font-normal text-secondary-foreground'}`}>
                {r.label}{r.note && <span className="block text-fine text-muted-foreground">{r.note}</span>}
              </th>
              <td className={`py-2.5 text-right align-top tabular-nums ${r.strong ? 'font-semibold' : ''}`}>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {footnote && <p className="mt-4 text-fine text-muted-foreground">{footnote}</p>}
      <p className="mt-6 text-caption">
        JantaHR works this out for every employee each month, with payslips and the PF and ESI files.{' '}
        <Link href="/signup" className="font-semibold text-primary underline underline-offset-2">Start a free trial</Link>
      </p>
    </div>
  );
}

/** Reads a rupee amount typed with or without commas; anything else counts as zero. */
export const parseRupees = (s: string) => {
  const n = Number(s.replace(/[₹,\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
