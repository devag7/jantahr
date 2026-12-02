import type { Metadata } from 'next';
import { FeaturesPage } from '@/components/marketing/features-page';
import { PLANS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Features: HR and payroll software for India',
  description: pageDescription('/features'),
  alternates: { canonical: '/features' },
};

export default function Features() {
  return <FeaturesPage freeMax={PLANS.find((p) => p.key === 'FREE')?.maxEmployees ?? null} />;
}
