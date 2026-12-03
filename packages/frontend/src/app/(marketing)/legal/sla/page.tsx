import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLine, INLINE_LINK, LegalPage } from '@/components/marketing/legal-page';
import { OPERATOR } from '@/lib/operator';
import { SITE_URL, pageDescription } from '@/lib/site';
import { SLA_CREDITS, SLA_TARGET } from '@/lib/status';

export const metadata: Metadata = { title: 'Service level agreement', description: pageDescription('/legal/sla'), alternates: { canonical: '/legal/sla' } };

const HOST = new URL(SITE_URL).host;
const pct = (n: number) => `${n.toFixed(1)}%`;
// SLA_CREDITS runs from the highest threshold down: each band is [its threshold, the next one)
const BANDS = SLA_CREDITS.map((s, i) => ({ range: SLA_CREDITS[i + 1] ? `Below ${pct(s.below)}, down to ${pct(SLA_CREDITS[i + 1].below)}` : `Below ${pct(s.below)}`, credit: `${s.credit}%` }));

const SECTIONS: [string, React.ReactNode][] = [
  ['Who it applies to', 'This agreement applies only to companies on the Enterprise plan and forms part of their terms of service, unless a signed order form says otherwise. The Free, Standard and Professional plans can follow the same live figures on the status page, but no uptime is promised on them.'],
  ['What is covered', `The hosted JantaHR web app and API at ${HOST}, or at your own address if your company runs on a dedicated deployment (its own Supabase project). The same checks then run against your deployment, and their results are what this agreement measures; they are shown on that deployment's status page and sent to you on request. The Android app talks to the same API, so it is covered through it; app stores and your own devices and networks are not.`],
  ['Our commitment', `At least ${SLA_TARGET}% monthly uptime in every calendar month, counted in India time. In a 30-day month that allows about 43 minutes of downtime.`],
  ['How uptime is measured', (
    <>
      Every 5 minutes, automated checks request the API&rsquo;s health address, which answers only when the API can reach the database, and the web app&rsquo;s home page.
      A 5-minute period is up when both checks succeed (an HTTP 2xx answer within 20 seconds) and down when either fails.
      A period with no check result counts as down for this agreement.
      Monthly uptime is the number of periods up, divided by all periods covered in the month minus excluded periods, times 100.
      A month is covered from the later of the first recorded check and the start of your Enterprise subscription; a part-month is counted over the part covered.
      The checks and their results are published live on the <Link href="/status" className={INLINE_LINK}>status page</Link>, which explains the method in full and shows the same calculation for the whole service, without exclusions.
    </>
  )],
  ['Service credits', (
    <>
      If a month&rsquo;s uptime falls below {SLA_TARGET}%, you receive a credit of part of that month&rsquo;s fee for the plan (for yearly billing, one twelfth of the yearly fee):
      <table className="mt-4 w-full text-body">
        <caption className="sr-only">Service credit by monthly uptime</caption>
        <thead><tr className="border-b text-left"><th scope="col" className="py-2 font-semibold">Monthly uptime</th><th scope="col" className="py-2 text-right font-semibold">Credit</th></tr></thead>
        <tbody>{BANDS.map((b) => <tr key={b.range} className="border-b"><td className="py-2">{b.range}</td><td className="py-2 text-right tabular-nums">{b.credit}</td></tr>)}</tbody>
      </table>
      <span className="mt-4 block">
        Credits are taken off your next invoice and are not paid out in cash. The most you can receive for one month is {SLA_CREDITS[SLA_CREDITS.length - 1].credit}% of that month&rsquo;s fee.
        Credits are the remedy for missed uptime under this agreement; they do not take away any right the law gives you that cannot be limited.
      </span>
    </>
  )],
  ['What is not counted', (
    <ul key="exclusions" className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
      <li>Scheduled maintenance that we announce at least 48 hours ahead by email to the account owner.</li>
      <li>Problems caused by your company: for example your own network, devices or browser, integrations you built, or use that breaks the acceptable-use terms.</li>
      <li>Events beyond our reasonable control (force majeure), such as natural disasters, war, government action, or a widespread failure of the internet or power in India. An outage of our hosting providers is not by itself such an event.</li>
      <li>Features we label beta or preview.</li>
    </ul>
  )],
  ['How to claim', `The account owner writes to ${OPERATOR.email} within 30 days after the end of the month, naming the company and the month. You do not need measurements of your own: we check the month against the recorded results and the excluded periods, reply within 2 working days with the figure and the credit, and apply the credit to your next invoice.`],
  ['Changes to this agreement', 'We may update this agreement. Enterprise account owners are told at least 30 days before a change that lowers the commitment or the credits takes effect, and a change never applies to a month that has already started.'],
];

export default function SlaPage() {
  return (
    <LegalPage title="Service level agreement" nav="SLA" intro={`The uptime JantaHR Cloud commits to on the Enterprise plan, how it is measured, and what you receive if a month falls short.`} sections={SECTIONS}>
      <ContactLine email={OPERATOR.email} />
    </LegalPage>
  );
}
