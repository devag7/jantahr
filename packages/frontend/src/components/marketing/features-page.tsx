import Link from 'next/link';
import { MarketingNav } from '@/components/marketing/marketing-nav';
import { Pill } from '@/components/marketing/landing';
import { DemoVideo } from '@/components/marketing/demo-video';
import { DEMO_FULL } from '@/components/marketing/demo-video.constants';
import { faqJsonLd } from '@/components/marketing/faq.constants';
import { FEATURE_GROUPS, HOW_TO, NOT_YET, type Feature } from '@/components/marketing/features.constants';
import { jsonLdScript } from '@/lib/agents/json-ld';
import { TRIAL_DAYS, freeUpTo, lowestPlanWith } from '@/lib/plans';
import { absoluteUrl } from '@/lib/site/site';

/** A stable anchor for a feature row (#monthly-payroll-run), so a link or a citation can point at one line. */
const anchor = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The first plan that includes a feature, from the plan catalogue; ungated features are on every plan. */
function planOf(f: Feature) {
  if (f.plan) return f.plan;
  if (f.selfHosted) return 'In the self-hosted edition.';
  if (!f.gate) return 'On every plan.';
  const plan = lowestPlanWith(f.gate);
  if (!plan) return null;
  if (plan.key === 'FREE') return 'On every plan.';
  const upTo = freeUpTo(f.gate);
  return upTo ? `Free for up to ${upTo} employees; on the ${plan.name} plan and above for larger teams.` : `On the ${plan.name} plan and above.`;
}

/**
 * Every feature on one page, grouped the way the app's navigation is, each with the first plan that includes it,
 * then the questions people ask about doing things in JantaHR. Long-form and plain: a reader, a search engine or an
 * answer engine can quote any row on its own. Structured data names the features (SoftwareApplication.featureList)
 * and the questions (FAQPage).
 */
export function FeaturesPage({ freeMax }: { freeMax: number | null }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': absoluteUrl('/features'),
        url: absoluteUrl('/features'),
        name: 'JantaHR features',
        inLanguage: 'en-IN',
        isPartOf: { '@id': absoluteUrl('/#website') },
        about: { '@id': absoluteUrl('/#software') },
        breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'JantaHR', item: absoluteUrl('/') },
          { '@type': 'ListItem', position: 2, name: 'Features', item: absoluteUrl('/features') },
        ] },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': absoluteUrl('/#software'),
        name: 'JantaHR',
        featureList: FEATURE_GROUPS.flatMap((g) => g.features.map((f) => `${f.name}: ${f.text}`)),
      },
    ],
  };

  return (
    <>
      <MarketingNav title="Features" />
      <main>
        <section className="bg-background px-4 pb-14 pt-12 sm:pb-16 sm:pt-20">
          <div className="mx-auto max-w-[860px] text-center">
            <h1 className="rise text-display font-semibold sm:text-hero">Every JantaHR feature.</h1>
            <p className="rise-2 mx-auto mt-5 max-w-[720px] text-tagline font-normal text-secondary-foreground sm:text-lead">
              HR and payroll for Indian companies of 10 to 200 people, from hiring to the final settlement, with the plan each is on.
            </p>
            <div className="rise-2 mt-8 flex flex-wrap items-center justify-center gap-4">
              <Pill href="/signup">Start free trial</Pill>
              <Pill href="/pricing" variant="outline">See pricing</Pill>
            </div>
          </div>
          {/* jump list: the groups below, as anchors */}
          <nav aria-label="Feature groups" className="mx-auto mt-12 max-w-[980px]">
            {/* one sideways row on phones, so the list does not fill the first screen; wrapped and centred from 640px */}
            <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 sm:pb-0">
              {FEATURE_GROUPS.map((g) => (
                <li key={g.id}><a href={`#${g.id}`} className="hit inline-flex whitespace-nowrap rounded-full border bg-card px-4 py-2.5 text-caption hover:border-primary">{g.short}</a></li>
              ))}
              <li><a href="#how-to" className="hit inline-flex whitespace-nowrap rounded-full border bg-card px-4 py-2.5 text-caption hover:border-primary">How to</a></li>
            </ul>
          </nav>
        </section>

        {/* the 50-second story of payday at a small shop, on the app's real screens; nothing downloads until play, sound only after the press */}
        <section id="demo" aria-labelledby="demo-title" className="scroll-mt-28 bg-background px-4 pb-16 sm:pb-20">
          <div className="mx-auto max-w-[980px] text-center">
            <h2 id="demo-title" className="text-display-sm font-semibold sm:text-display">See a payday in 50 seconds.</h2>
            <p className="mx-auto mt-4 max-w-[640px] text-body text-secondary-foreground">A 12-person shop runs payroll, sends payslips to phones, approves leave and ticks off every deadline.</p>
            <DemoVideo clip={DEMO_FULL} className="mt-10" />
          </div>
        </section>

        <section className="bg-card px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-[980px] space-y-16">
            <p className="mx-auto max-w-[760px] text-body text-secondary-foreground">
              JantaHR is open-source HR and payroll software for India: employee records, monthly payroll with PF, ESI, TDS, professional tax and labour welfare fund, every statutory deadline, and self-service on the web and in an Android app.
              {freeMax ? ` The Free plan covers up to ${freeMax} employees and ` : ' '}
              paid plans are priced per employee a month (<Link href="/pricing" className="text-primary underline underline-offset-2">see pricing</Link>).
            </p>
            {FEATURE_GROUPS.map((g) => (
              <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="scroll-mt-28">
                <h2 id={`${g.id}-title`} className="text-display-sm font-semibold">{g.title}</h2>
                <p className="mt-3 max-w-[760px] text-body text-secondary-foreground">{g.summary}</p>
                <dl className="mt-6 divide-y rounded-lg border bg-background">
                  {g.features.map((f) => {
                    const plan = planOf(f);
                    return (
                      <div key={f.name} id={anchor(f.name)} className="grid scroll-mt-28 gap-1 px-5 py-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-6 sm:px-6">
                        <dt className="text-body-strong">{f.name}</dt>
                        {/* the plan sits in the same sentence run, so the Markdown and plain-text copies read "... On every plan." */}
                        <dd className="text-body text-secondary-foreground">{f.text}{plan && <>{' '}<span className="mt-1 block text-caption text-muted-foreground">{plan}</span></>}</dd>
                      </div>
                    );
                  })}
                </dl>
                {g.link && <p className="mt-4 text-body"><Link href={g.link.href} className="text-primary underline underline-offset-2">{g.link.label}</Link></p>}
              </section>
            ))}

            <section id="not-yet" aria-labelledby="not-yet-title" className="scroll-mt-28">
              <h2 id="not-yet-title" className="text-display-sm font-semibold">Not in JantaHR today</h2>
              <p className="mt-3 max-w-[760px] text-body text-secondary-foreground">Other HR suites offer these, and JantaHR does not yet. If one matters to you, <Link href="/contact" className="text-primary underline underline-offset-2">tell us</Link>; the source is open, so you can also see what is being built.</p>
              <ul className="mt-6 list-disc space-y-1.5 pl-5 text-body text-secondary-foreground marker:text-muted-foreground">
                {NOT_YET.map((n) => <li key={n}>{n}</li>)}
              </ul>
            </section>
          </div>
        </section>

        <section id="how-to" aria-labelledby="how-to-title" className="scroll-mt-28 bg-background px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-[760px]">
            <h2 id="how-to-title" className="text-center text-display-sm font-semibold sm:text-display">How to do common jobs</h2>
            <p className="mx-auto mt-4 max-w-[600px] text-center text-body text-secondary-foreground">The common jobs in JantaHR, with the menu path to each.</p>
            {/* open, numbered steps: every answer is in the page as read, not behind a disclosure */}
            <div className="mt-10 divide-y rounded-lg border bg-card">
              {HOW_TO.map((h) => (
                <article key={h.q} id={anchor(h.q)} className="scroll-mt-28 px-6 py-6 sm:px-8">
                  <h3 className="text-body-strong">{h.q}</h3>
                  <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-body text-secondary-foreground marker:text-muted-foreground">
                    {h.steps.map((step) => <li key={step}>{step}</li>)}
                  </ol>
                </article>
              ))}
            </div>
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd(HOW_TO.map((h) => ({ q: h.q, a: h.steps.join(' ') })))) }} />
        </section>

        <section className="bg-tile-3 px-4 py-20 text-center text-white">
          <h2 className="text-display-sm font-semibold sm:text-display">Try every feature for {TRIAL_DAYS} days.</h2>
          <p className="mx-auto mt-4 max-w-[560px] text-body text-on-dark-muted">The trial includes every Professional feature. No card needed, and we set it up for you free.</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4"><Pill href="/signup">Start free trial</Pill><Pill href="/free-setup" variant="on-dark">Get free setup</Pill></div>
        </section>
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
    </>
  );
}
