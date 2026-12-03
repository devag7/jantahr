import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingNav } from '@/components/marketing/marketing-nav';
import { PricingPlans } from '@/components/marketing/pricing-plans';
import { Faq } from '@/components/marketing/faq';
import { FAQ, faqJsonLd } from '@/components/marketing/faq.constants';
import { jsonLdScript } from '@/lib/agents/json-ld';

export const metadata: Metadata = { title: 'Pricing: HR and payroll per employee', description: 'JantaHR Cloud prices in rupees per employee a month: Free up to 20 employees, Standard, Professional and Enterprise, a 14-day trial and the free self-hosted edition.', alternates: { canonical: '/pricing' } };

export default function PricingPage() {
  return (
    <>
      <MarketingNav title="Pricing" />
      <main className="bg-background px-4 pb-24 pt-16">
        <div className="mx-auto max-w-[1080px]">
          <div className="mx-auto max-w-[760px] text-center">
            <h1 className="text-display font-semibold sm:text-hero">Pay per employee.</h1>
            <p className="mt-4 text-tagline font-normal text-secondary-foreground sm:text-lead">Every plan includes leave, attendance, self-service and the DPDP privacy tools.</p>
            <p className="mt-3 text-body text-secondary-foreground">Setup is free on every plan: <Link href="/free-setup" className="text-primary underline underline-offset-2 hover:decoration-2">we import your employees and salaries for you</Link>.</p>
          </div>
          <div className="mt-12"><PricingPlans /></div>
          <p className="mx-auto mt-8 max-w-[760px] text-center text-body text-secondary-foreground">
            Enterprise includes a 99.9% monthly uptime commitment with service credits: read the <Link href="/legal/sla" className="text-primary underline underline-offset-2 hover:decoration-2">service level agreement</Link>.
            Every plan can follow live uptime on the <Link href="/status" className="text-primary underline underline-offset-2 hover:decoration-2">status page</Link>.
          </p>
          <section className="mx-auto mt-24 max-w-[760px]">
            <h2 className="text-center text-display font-semibold">Questions</h2>
            <div className="mt-10"><Faq items={FAQ} /></div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd(FAQ)) }} />
          </section>
        </div>
      </main>
    </>
  );
}
