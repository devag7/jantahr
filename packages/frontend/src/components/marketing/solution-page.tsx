import Link from 'next/link';
import { MarketingNav } from '@/components/marketing/marketing-nav';
import { INLINE_LINK } from '@/components/marketing/legal-page';
import { Pill } from '@/components/marketing/landing';
import { Faq } from '@/components/marketing/faq';
import { DemoVideo } from '@/components/marketing/demo-video';
import type { DemoClip } from '@/components/marketing/demo-video.constants';
import { faqJsonLd } from '@/components/marketing/faq.constants';
import { jsonLdScript, toolJsonLd } from '@/lib/agents/json-ld';
import { SITE_URL, pageDescription } from '@/lib/site/site';

/** A section may show a short clip of the app doing what it says, and end with one link to a related page, shown as underlined text. */
export interface SolutionSection { title: string; text?: string; points?: string[]; video?: DemoClip; link?: SolutionCta }
export interface SolutionCta { href: string; label: string }

/**
 * A focused landing page (free setup, payroll, free plan, the calculators): a parchment hero with two actions, headed sections of
 * short points on white, optional questions, and the dark closing band of the home page. Copy lives in each page.
 */
export function SolutionPage({ nav, title, lead, primary, secondary, tool, toolSchema, sections, related, faq, closing }: {
  nav: string;
  title: string;
  lead: string;
  primary: SolutionCta;
  secondary?: SolutionCta;
  /** An interactive tool (a calculator) shown on its own band right under the hero. */
  tool?: React.ReactNode;
  /** For a calculator page: its path and name, so the tool is described as a free WebApplication in structured data. */
  toolSchema?: { path: string; name: string };
  sections: SolutionSection[];
  /** Links to the pages a reader would want next, shown under the sections. */
  related?: SolutionCta[];
  faq?: { q: string; a: string }[];
  closing: { title: string; text: string; cta: SolutionCta };
}) {
  return (
    <>
      <MarketingNav title={nav} />
      <main>
        <section className="bg-background px-4 pb-16 pt-12 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-[860px] text-center">
            <h1 className="rise text-display font-semibold sm:text-hero">{title}</h1>
            <p className="rise-2 mx-auto mt-5 max-w-[640px] text-tagline font-normal text-secondary-foreground sm:text-lead">{lead}</p>
            <div className="rise-2 mt-8 flex flex-wrap items-center justify-center gap-4">
              <Pill href={primary.href}>{primary.label}</Pill>
              {secondary && <Pill href={secondary.href} variant="outline">{secondary.label}</Pill>}
            </div>
          </div>
        </section>

        {tool && (
          <section className="bg-card px-4 pt-16 sm:pt-20">
            <div className="mx-auto max-w-[980px]">{tool}</div>
            {toolSchema && (
              <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(toolJsonLd({ siteUrl: SITE_URL, path: toolSchema.path, name: toolSchema.name, description: pageDescription(toolSchema.path) ?? lead })) }} />
            )}
          </section>
        )}

        <section className="bg-card px-4 py-16 sm:py-20">
          <div className="mx-auto grid max-w-[980px] gap-x-12 gap-y-12 md:grid-cols-2">
            {sections.map((s) => (
              <article key={s.title}>
                <h2 className="text-tagline font-semibold">{s.title}</h2>
                {s.text && <p className="mt-3 text-body text-secondary-foreground">{s.text}</p>}
                {s.points && (
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-body text-secondary-foreground marker:text-muted-foreground">
                    {s.points.map((p) => <li key={p}>{p}</li>)}
                  </ul>
                )}
                {s.video && <DemoVideo clip={s.video} className="mt-5" />}
                {s.link && <p className="mt-3 text-body"><Link className={INLINE_LINK} href={s.link.href}>{s.link.label}</Link></p>}
              </article>
            ))}
            {related && related.length > 0 && (
              <nav aria-label="Related pages">
                <h2 className="text-tagline font-semibold">Related pages</h2>
                <ul className="mt-3 space-y-1.5 text-body">
                  {related.map((r) => <li key={r.href}><Link className={INLINE_LINK} href={r.href}>{r.label}</Link></li>)}
                </ul>
              </nav>
            )}
          </div>
        </section>

        {faq && faq.length > 0 && (
          <section className="bg-background px-4 py-16 sm:py-20">
            <div className="mx-auto max-w-[760px]">
              <h2 className="text-center text-display-sm font-semibold sm:text-display">Questions</h2>
              <div className="mt-10"><Faq items={faq} /></div>
            </div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd(faq)) }} />
          </section>
        )}

        <section className="bg-tile-3 px-4 py-20 text-center text-white">
          <h2 className="text-display-sm font-semibold sm:text-display">{closing.title}</h2>
          <p className="mx-auto mt-4 max-w-[560px] text-body text-on-dark-muted">{closing.text}</p>
          <div className="mt-8"><Pill href={closing.cta.href}>{closing.cta.label}</Pill></div>
        </section>
      </main>
    </>
  );
}
