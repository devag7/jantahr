import { ANDROID_PLAY_LIVE } from './features.constants';
import { APP_SCREENS, srcSetOf, type AppScreenName } from './shots';

/** The five screens, in the order a working day reaches them; `who` is the person who uses that screen. */
const SCREENS: { name: AppScreenName; who: 'Employees' | 'Managers'; title: string; text: string }[] = [
  { name: 'checkin', who: 'Employees', title: 'Check in', text: 'One tap sends their location, with an optional selfie.' },
  { name: 'attendance', who: 'Employees', title: 'See the month', text: 'Present, leave, late and half days on a calendar. Tap a day to ask for a correction.' },
  { name: 'leave', who: 'Employees', title: 'Apply for leave', text: 'The balance of each leave type, and where every request stands.' },
  { name: 'payslips', who: 'Employees', title: 'Open payslips', text: 'Each month’s take-home, and the full payslip as a PDF.' },
  { name: 'approvals', who: 'Managers', title: 'Approve requests', text: 'Leave, attendance corrections, expenses and travel, approved or rejected in one place.' },
];

/**
 * Real Android app screens in a plain device frame: a black bezel with the system's one shadow, no drawn notch or
 * status bar (the screenshots carry their own). Five across from 1280 px; below that a strip that scrolls sideways
 * inside its own box, so the page itself never scrolls sideways.
 */
export function PhoneShowcase() {
  return (
    <section id="app" aria-labelledby="app-title" className="mx-auto max-w-[1400px] overflow-clip rounded-panel bg-tile-2 px-4 py-20 text-white sm:py-24">
      <div className="mx-auto max-w-[720px] text-center">
        <h2 id="app-title" className="text-display-sm font-semibold sm:text-display">Self-service on the phone.</h2>
        <p className="mx-auto mt-4 max-w-[600px] text-body text-on-dark-muted">Employees check in, apply for leave and open payslips from their phones, and managers answer requests. These are screens from the JantaHR Android app{ANDROID_PLAY_LIVE ? '.' : ', in closed testing on Google Play.'}</p>
      </div>
      {/* the strip scrolls with keys too: it is a focusable region with a name */}
      <div role="region" aria-label="Android app screens" tabIndex={0} className="-mx-4 mt-12 snap-x snap-mandatory scroll-px-4 overflow-x-auto px-4 pb-2 xl:mx-auto xl:max-w-[1180px] xl:overflow-visible xl:pb-0">
        <ul className="flex w-max gap-5 xl:grid xl:w-auto xl:grid-cols-5 xl:gap-6">
          {SCREENS.map((s) => {
            const shot = APP_SCREENS[s.name];
            return (
              <li key={s.name} className="w-[64vw] max-w-[240px] shrink-0 snap-start xl:w-auto xl:max-w-none">
                <figure>
                  <div className="reveal rounded-device bg-black p-1.5 shadow-product">
                    {/* eslint-disable-next-line @next/next/no-img-element -- next/image is unoptimised here (see next.config.mjs), so srcset is written by hand */}
                    <img src={shot.src} srcSet={srcSetOf(shot)} sizes="(max-width: 1280px) 240px, 210px" alt={shot.alt}
                      width={shot.width} height={shot.height} loading="lazy" decoding="async"
                      className="h-auto w-full rounded-device-screen bg-white" />
                  </div>
                  <figcaption className="mt-6 pr-2">
                    <p className="text-fine text-on-dark-muted">{s.who}</p>
                    <p className="mt-1 text-body-strong">{s.title}</p>
                    <p className="mt-1 text-body text-on-dark-muted">{s.text}</p>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
      </div>
      {/* until the Play listing is public, say how staff use JantaHR on a phone today */}
      {!ANDROID_PLAY_LIVE && (
        <p className="mx-auto mt-16 max-w-[600px] text-center text-caption text-on-dark-muted">Until the app is public, the same check-in, leave, payslips and approvals work in any phone&apos;s browser.</p>
      )}
    </section>
  );
}
