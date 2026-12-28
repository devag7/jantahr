import Link from 'next/link';
import { Briefcase, Check, Smartphone, UserCheck, UsersRound, type LucideIcon } from 'lucide-react';
import { MarketingNav } from '@/components/marketing/marketing-nav';
import { ProductShot } from '@/components/marketing/product-shot';
import { ProductTour } from '@/components/marketing/product-tour';
import { ModuleTabs } from '@/components/marketing/module-tabs';
import { PhoneShowcase } from '@/components/marketing/phone-showcase';
import { Faq } from '@/components/marketing/faq';
import { FAQ } from '@/components/marketing/faq.constants';
import { COMPLIANCE_FACTS, LAW_CLUSTERS, RULES_CURRENT_TO, STEPS, TRUST } from '@/components/marketing/landing.constants';
import { PLANS, formatRupees } from '@/lib/plans';
import { cn } from '@/lib/utils';

/** The questions the home page answers: the first five of the pricing FAQ. */
export const HOME_FAQ = FAQ.slice(0, 5);

import { Pill } from '@/components/marketing/pill';

export { Pill };

/** Who uses JantaHR and what each of them does there: lines from /features, nothing the product does not do. */
const WHO: { title: string; icon: LucideIcon; points: string[] }[] = [
  { title: 'Owners and founders', icon: Briefcase, points: ['Payroll cost and headcount on the home page', 'Every statutory due date, and what is filed', 'A price per employee, and no data lost if you cancel'] },
  { title: 'HR and payroll teams', icon: UsersRound, points: ['One run from attendance to payslips', 'The EPF ECR, ESI and bank advice files each month', 'Onboarding, exits and the final settlement'] },
  { title: 'Managers', icon: UserCheck, points: ['Approve leave, attendance and expenses from the phone', 'See who in the team is away', 'Goals and appraisals for the team'] },
  { title: 'Employees', icon: Smartphone, points: ['Check in from the office or the phone', 'Apply for leave and see the balance', 'Download payslips and declare investments'] },
];

/** Public landing page (cloud edition). Light tiles alternate Parchment and White; dark tiles are rounded panels inset from the page edges. */
export function Landing() {
  const free = PLANS.find((p) => p.key === 'FREE');
  // the cheapest per-employee price any paid plan has (billed yearly), so the edition card cannot drift from the catalogue
  const lowestPaid = Math.min(...PLANS.flatMap((p) => (p.pricePaise && p.pricePaise.ANNUAL > 0 ? [p.pricePaise.ANNUAL] : [])));
  const paidFrom = `paid plans from ${formatRupees(lowestPaid)} per employee a month.`;
  const cloudPrice = free?.maxEmployees ? `Free for up to ${free.maxEmployees} employees; ${paidFrom}` : `${paidFrom[0].toUpperCase()}${paidFrom.slice(1)}`;
  return (
    <>
      <MarketingNav />
      <main>
        {/* hero: parchment tile, centred stack, a four-view product tour */}
        <section className="bg-background px-4 pb-16 pt-12 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-[980px] text-center">
            <h1 className="rise text-display font-semibold sm:text-hero">Payroll that keeps up<br className="hidden sm:block" /> with Indian law.</h1>
            <p className="rise-2 mx-auto mt-5 max-w-[720px] text-tagline font-normal text-secondary-foreground sm:text-lead">PF, ESI, TDS and professional tax worked out every month, for companies of up to 200 people. Payroll is free for up to 10 employees.</p>
            <div className="rise-2 mt-8 flex flex-wrap items-center justify-center gap-4">
              <Pill href="/signup">Start free trial</Pill>
              <Pill href="/pricing" variant="outline">See pricing</Pill>
            </div>
            <p className="rise-2 mt-5 text-body text-secondary-foreground">Moving from spreadsheets? <Link href="/free-setup" className="text-primary underline underline-offset-2 hover:decoration-2">We set it up for you, free.</Link></p>
          </div>
          <ProductTour />
        </section>

        {/* trust strip: plain facts, no cards */}
        <section aria-label="At a glance" className="bg-card px-4 py-7">
          {/* one row where it fits (1280+), a centred 2 x 2 block below that, a column on small phones */}
          <ul className="mx-auto grid w-fit grid-cols-1 gap-x-12 gap-y-3 sm:grid-cols-2 xl:flex xl:w-auto xl:justify-center xl:gap-12">
            {TRUST.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5 whitespace-nowrap text-body text-secondary-foreground"><Icon className="h-5 w-5 shrink-0 text-foreground" aria-hidden />{text}</li>
            ))}
          </ul>
        </section>

        {/* a 50-second story of payday at a small shop, on the app's real screens; nothing downloads until play, sound only after the press */}
        <section aria-labelledby="demo-video" className="bg-background px-4 pt-20 sm:pt-24">
          <div className="mx-auto max-w-[980px] text-center">
            <h2 id="demo-video" className="text-display-sm font-semibold sm:text-display">See a payday in 50 seconds.</h2>
            <p className="mt-4 text-body text-secondary-foreground">A 12-person shop runs payroll, sends payslips to phones, approves leave and ticks off every deadline.</p>
            <video className="mt-10 aspect-video w-full rounded-xl border bg-card shadow-sm" controls playsInline preload="none" width={1280} height={720} poster="/marketing/demo/jantahr-demo-poster.webp" aria-label="JantaHR in 50 seconds: payday at a small shop, with a voiceover and captions">
              <source src="/marketing/demo/jantahr-demo.mp4" type="video/mp4" />
              <track kind="captions" src="/marketing/demo/jantahr-demo.en.vtt" srcLang="en" label="English" default />
            </video>
          </div>
        </section>

        {/* the product, area by area: pill tabs over one panel each (every panel stays in the HTML) */}
        <section id="modules" className="bg-background px-4 py-20 sm:py-24">
          <div id="payroll" className="mx-auto max-w-[1180px] scroll-mt-24">
            <div className="mx-auto max-w-[720px] text-center">
              <h2 className="text-display-sm font-semibold sm:text-display">One app for HR and payroll.</h2>
              <p className="mt-4 text-body text-secondary-foreground">Leave, attendance, hiring, exits and reviews run on the same employee records as payroll, so nothing is typed twice.</p>
            </div>
            <div className="mt-10"><ModuleTabs /></div>
            <div className="mt-10 text-center"><Pill href="/features" variant="outline">See every feature</Pill></div>
          </div>
        </section>

        {/* compliance: dark rounded panel, inset from the page edges */}
        <div className="px-3 sm:px-4">
        <section id="compliance" className="mx-auto max-w-[1400px] rounded-panel bg-tile-1 px-4 py-20 text-white sm:py-24">
          <div className="mx-auto max-w-[980px] text-center">
            <h2 className="text-display-sm font-semibold sm:text-display">Every deadline, on one calendar.</h2>
            <p className="mx-auto mt-4 max-w-[680px] text-tagline font-normal text-on-dark-muted sm:text-lead">Salary and TDS by the 7th, EPF and ESI by the 15th, quarterly returns, bonus and final settlements, each ticked off with its challan number.</p>
            <dl className="mx-auto mt-10 grid max-w-[760px] gap-6 text-center sm:grid-cols-3">
              {COMPLIANCE_FACTS.map((f) => (
                <div key={f.title}><dt className="text-body-strong">{f.title}</dt><dd className="mt-1 text-body text-on-dark-muted">{f.detail}</dd></div>
              ))}
            </dl>
          </div>
          <ProductShot name="compliance" className="mt-14 max-w-[1024px]" />
        </section>
        </div>


        {/* who uses it: one card per kind of user, what they do in JantaHR */}
        <section id="who" aria-labelledby="who-title" className="bg-card px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-[1180px]">
            <h2 id="who-title" className="mx-auto max-w-[720px] text-center text-display-sm font-semibold sm:text-display">A view for each person in the company.</h2>
            <ul className="mt-12 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {WHO.map((w) => (
                <li key={w.title} className="flex flex-col rounded-panel bg-background p-7">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary"><w.icon className="h-5 w-5" aria-hidden /></span>
                  <h3 className="mt-5 text-tagline font-semibold">{w.title}</h3>
                  <ul className="mt-4 space-y-2.5">
                    {w.points.map((pt) => <li key={pt} className="flex gap-2.5 text-body text-secondary-foreground"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />{pt}</li>)}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* the Android app: real screens in a device frame, dark rounded panel */}
        <div className="px-3 sm:px-4"><PhoneShowcase /></div>

        {/* how it works: three verbs, a row on desktop and a column on phones */}
        <section className="bg-card px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-[980px]">
            <h2 className="text-center text-display-sm font-semibold sm:text-display">From sign-up to payslips.</h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {STEPS.map((s) => (
                <li key={s.title}>
                  <h3 className="text-tagline font-semibold">{s.title}</h3>
                  <p className="mt-2 text-body text-secondary-foreground">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* law coverage: parchment tile, chips grouped by area */}
        <section id="law" className="bg-background px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-[1024px]">
            <div className="mx-auto max-w-[720px] text-center">
              <h2 className="text-display-sm font-semibold sm:text-display">Current with Indian law.</h2>
              <p className="mt-4 text-body text-secondary-foreground">Built on central and state rules notified up to {RULES_CURRENT_TO}, and updated as new notifications arrive.</p>
            </div>
            <div className="mx-auto mt-12 grid max-w-[860px] gap-x-12 gap-y-8 md:grid-cols-2">
              {LAW_CLUSTERS.map((c) => (
                <div key={c.title}>
                  <h3 className="text-caption-strong text-muted-foreground">{c.title}</h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {c.items.map((l) => <li key={l} className="rounded-full border bg-card px-4 py-2.5 text-caption sm:whitespace-nowrap">{l}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* pricing teaser: one row, numbers from the plan catalogue */}
        <section className="bg-card px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-[1024px]">
            <div className="mx-auto max-w-[720px] text-center">
              <h2 className="text-display-sm font-semibold sm:text-display">Priced per employee.</h2>
              <p className="mt-4 text-body text-secondary-foreground">{free?.maxEmployees ? `Free for up to ${free.maxEmployees} employees. ` : ''}Paid plans are a monthly price for each active employee.</p>
            </div>
            <ul className="mt-12 grid divide-y rounded-lg border bg-background sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
              {PLANS.map((p, i) => (
                <li key={p.key} className={cn('px-6 py-6', i % 2 === 1 && 'sm:border-l lg:border-l-0', i >= 2 && 'sm:border-t lg:border-t-0')}>
                  <h3 className="text-body-strong">{p.name}</h3>
                  <p className="mt-3 text-display-sm font-semibold tabular">{p.pricePaise ? formatRupees(p.pricePaise.ANNUAL) : 'Custom'}</p>
                  <p className="mt-1 text-caption text-muted-foreground">
                    {!p.pricePaise ? `From ${p.minSeats} employees` : p.pricePaise.ANNUAL > 0 ? 'Per employee a month, billed yearly' : p.maxEmployees ? `Up to ${p.maxEmployees} employees` : 'No charge'}
                  </p>
                  <p className="mt-3 text-caption text-secondary-foreground">{p.summary}</p>
                </li>
              ))}
            </ul>
            <div className="mt-10 text-center"><Pill href="/pricing" variant="outline">See pricing</Pill></div>
          </div>
        </section>

        {/* questions: reused from the pricing page */}
        <section className="bg-background px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-[760px]">
            <h2 className="text-center text-display-sm font-semibold sm:text-display">Questions</h2>
            <div className="mt-10"><Faq items={HOME_FAQ} /></div>
          </div>
        </section>

        {/* editions: white tile, two utility cards */}
        <section className="bg-card px-4 py-20 sm:py-24">
          <div className="mx-auto max-w-[980px]">
            <h2 className="text-center text-display-sm font-semibold sm:text-display">Our cloud, or yours.</h2>
            <div className="mt-12 grid gap-5 md:grid-cols-2">
              <article className="flex flex-col rounded-lg border bg-background p-8">
                <h3 className="text-tagline font-semibold">JantaHR Cloud</h3>
                <p className="mt-3 flex-1 text-body text-secondary-foreground">Hosted in India on Supabase and Vercel, with backups, updates and statutory changes handled for you. {cloudPrice}</p>
                <div className="mt-8"><Pill href="/signup">Start free trial</Pill></div>
              </article>
              <article className="flex flex-col rounded-lg border bg-background p-8">
                <h3 className="text-tagline font-semibold">Self-hosted</h3>
                <p className="mt-3 flex-1 text-body text-secondary-foreground">Run the complete suite on your own servers with Supabase and OrioleDB Postgres. Every feature and no employee limit, at no licence cost.</p>
                <div className="mt-8"><Pill href="/self-hosting" variant="outline">Read the setup guide</Pill></div>
              </article>
            </div>
          </div>
        </section>

        {/* closing band: dark rounded panel */}
        <div className="bg-card px-3 pb-3 sm:px-4 sm:pb-4">
        <section className="mx-auto max-w-[1400px] rounded-panel bg-tile-3 px-4 py-20 text-center text-white">
          <h2 className="text-display-sm font-semibold sm:text-display">Run next month&apos;s payroll here.</h2>
          <p className="mx-auto mt-4 max-w-[560px] text-body text-on-dark-muted">The first 14 days include every Professional feature. No card needed.</p>
          <div className="mt-8"><Pill href="/signup">Start free trial</Pill></div>
        </section>
        </div>
      </main>
    </>
  );
}
