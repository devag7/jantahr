import { Check } from 'lucide-react';
import { SHOTS, srcSetOf } from '@/components/marketing/shots';
import { isCloudWeb } from '@/lib/edition';

/** Facts already on the public site (cloud) or true of every install (self-hosted). Nothing else goes here. */
const CLOUD = {
  title: 'Payroll that keeps up with Indian law.',
  points: ['PF, ESI, TDS and professional tax worked out every month', 'Free for up to 20 employees, and a 14-day trial of every feature with no card', 'Your data is hosted in India'],
};
const SELF_HOSTED = {
  title: 'HR and payroll for your company.',
  points: ['PF, ESI, TDS and professional tax worked out every month', 'Leave, attendance and payslips for every employee', 'Runs on your own server'],
};

const EMPTY_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/**
 * The sign-in family's one committed brand surface (docs/PRODUCT.md, principle 2): the Home hero blue, inset like the
 * marketing nav, with three plain facts and the real Home screen resting at its foot. Wide screens only.
 */
export function AuthPanel() {
  const copy = isCloudWeb ? CLOUD : SELF_HOSTED;
  const shot = SHOTS.overview;
  return (
    <aside aria-label="About JantaHR" className="sticky top-3 hidden h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-[28px] bg-[#0066cc] text-white lg:flex dark:bg-[#0058b0]">
      <div className="px-12 pt-14 xl:px-14 xl:pt-16">
        <h2 className="max-w-[15ch] text-[40px] font-semibold leading-[1.1] tracking-[-0.4px] xl:text-[44px]">{copy.title}</h2>
        <ul className="mt-8 max-w-[44ch] space-y-3.5">
          {copy.points.map((p) => (
            <li key={p} className="flex gap-3 text-body text-white/90">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20"><Check className="h-3 w-3" strokeWidth={3} aria-hidden /></span>
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="relative mt-12 min-h-0 flex-1">
        {/* the screenshot is offered only to wide screens; elsewhere the img falls back to an empty pixel, so phones fetch nothing */}
        <picture>
          <source media="(min-width: 1024px)" srcSet={srcSetOf(shot)} sizes="720px" />
          {/* eslint-disable-next-line @next/next/no-img-element -- next/image is unoptimised here (see next.config.mjs), so srcset is written by hand */}
          <img src={EMPTY_PIXEL} alt="" width={shot.width} height={shot.height} loading="lazy" decoding="async"
            className="absolute left-12 top-0 w-[720px] max-w-none rounded-tl-xl shadow-product xl:left-14" />
        </picture>
      </div>
    </aside>
  );
}
