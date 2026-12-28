/**
 * Timeline of the product cut. Monika's take (public/product/vo.mp3, eleven_v4) is split into seven lines
 * (vo-1..7.mp3); SEG gives each line's window in that take, W the word starts ElevenLabs returned for it.
 * Scenes start PRE seconds before their line, so the picture leads the voice a little.
 */
export const FPS = 30;

/** Each line's [start, end] in the full take, seconds. */
export const SEG: [number, number][] = [
  [0, 3.16], [3.2, 9.26], [9.28, 11.64], [11.64, 14.28], [14.28, 17.26], [17.26, 19.84], [19.84, 22.91],
];
/** Silence after each line before the next one, seconds. */
const GAPS = [0.5, 0.45, 0.35, 0.45, 0.6, 0.35];
const VO0 = 0.4;
const PRE = 0.27;
const TAIL = 2.6;

/** Where each line starts in the video, seconds. */
export const LINE_AT: number[] = [];
{
  let t = VO0;
  SEG.forEach(([a, b], i) => {
    LINE_AT.push(t);
    t += b - a + (GAPS[i] ?? 0);
  });
}
const lastEnd = LINE_AT[6] + (SEG[6][1] - SEG[6][0]);
export const TOTAL_FRAMES = Math.round((lastEnd + TAIL) * FPS);

/** Scene i starts here (frames); scene 0 starts at 0. */
export const SCENE_AT = LINE_AT.map((t, i) => (i === 0 ? 0 : Math.round((t - PRE) * FPS)));
export const SCENE_LEN = SCENE_AT.map((a, i) => (i < 6 ? SCENE_AT[i + 1] : TOTAL_FRAMES) - a);

/** Word start times in the full take, as returned with the voice. */
export const W = {
  payroll: 0, whole: 0.8, team: 1.2, done: 1.76, clicks: 2.4,
  pf: 3.28, esi: 4.08, professional: 5.4, tds: 6.48, worked: 7.36, every: 8.24, salary: 8.56,
  payslips: 9.36, land: 10.08, everyPhone: 10.64, phone: 10.96,
  leave: 11.68, requests: 12.12, approve: 12.8, tap: 13.6,
  everyFiling: 14.32, filing: 14.64, deadline: 15.04, tracked: 15.8, place: 16.48,
  payrollFree: 17.32, free: 17.92, ten: 18.8, employees: 19.16,
  start: 19.92, startFree: 20.16, janta: 20.68, com: 22.48,
} as const;

/** Frame within scene `i` at which a word of line `i` is spoken. */
export const wf = (i: number, t: number) => Math.round((LINE_AT[i] + (t - SEG[i][0])) * FPS) - SCENE_AT[i];
/** Frame within scene `i` at which its line starts. */
export const lineStart = (i: number) => Math.round(LINE_AT[i] * FPS) - SCENE_AT[i];

/** Caption text for each line (the site's WebVTT track). */
export const LINES = [
  'Payroll for your whole team, done in a few clicks.',
  'PF, ESI, professional tax and TDS, worked out for every salary.',
  'Payslips land on every phone.',
  'Leave requests? Approve in one tap.',
  'Every filing deadline, tracked in one place.',
  'Payroll is free for up to ten employees.',
  'Start free at jantahr.devshipit.com.',
];
