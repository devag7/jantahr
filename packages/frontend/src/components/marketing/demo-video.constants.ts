/** A video on the marketing pages: the file, its poster frame, its captions, and a label for screen readers. */
export interface DemoClip { src: string; poster: string; captions: string; label: string }

const demo = (name: string, label: string): DemoClip => ({
  src: `/marketing/demo/${name}.mp4`,
  poster: `/marketing/demo/${name}-poster.webp`,
  captions: `/marketing/demo/${name}.en.vtt`,
  label,
});

/** The 50-second story of payday at a small shop, on the app's real screens (shown on the features page). */
export const DEMO_FULL = demo('jantahr-demo', 'JantaHR in 50 seconds: payday at a small shop, with a voiceover and captions');

/** Single scenes cut from the same video, each beside the copy it shows. */
export const DEMO_CLIPS = {
  deductions: demo('jantahr-clip-deductions', 'PF, ESI, professional tax and TDS taken off a month’s salaries in JantaHR, with a voiceover and captions'),
  payslip: demo('jantahr-clip-payslip', 'A payroll run approved in JantaHR and the payslip on an employee’s phone, with a voiceover and captions'),
  leave: demo('jantahr-clip-leave', 'A half-day leave request approved in one tap in the JantaHR app, with a voiceover and captions'),
  deadlines: demo('jantahr-clip-deadlines', 'The JantaHR compliance calendar with salary, TDS, EPF and ESI deadlines ticked off, with a voiceover and captions'),
} satisfies Record<string, DemoClip>;
