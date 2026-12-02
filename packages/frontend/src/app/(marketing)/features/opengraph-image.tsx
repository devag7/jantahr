import { ImageResponse } from 'next/og';
import { FEATURE_GROUPS } from '@/components/marketing/features.constants';
import { OG_SIZE, OgCard, OgChip, ogFonts } from '../../_og/card';

export const alt = 'JantaHR features: every HR and payroll feature and the plan it is on';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** Share card for /features: the feature groups, read from the same list the page renders. */
export default async function Image() {
  return new ImageResponse(
    <OgCard title={['Every JantaHR feature,', 'on one page.']} lead="HR and payroll for Indian companies of 10 to 200 people, from hiring to the final settlement.">
      {FEATURE_GROUPS.slice(0, 6).map((g) => <OgChip key={g.id}>{g.short}</OgChip>)}
    </OgCard>,
    { ...size, fonts: await ogFonts() },
  );
}
