/**
 * Timing for the small-business demo, from the voiceover's word timestamps (ElevenLabs alignment, checked with a
 * Scribe read-back). The take is one file split into eight lines (public/smb/vo-1..8.mp3, cut in the pause before
 * each line); the video gives each line a short breath after it, so pictures have room and words never rush.
 */
import { FPS } from '../theme';

/** Where each line starts in the original take, and where the take ends. */
export const CUTS = [0, 4.47, 9.19, 15.58, 19.21, 23.0, 30.57, 36.58, 43.81];
/** Extra silence after each line in the video. */
const GAPS = [0.35, 0.55, 0.5, 0.55, 0.55, 0.55, 0.55];
const LEAD = 0.35;
export const TAIL = 2.2;

/** Seconds into the video at which line i (0-based) starts playing. */
export const LINE_AT: number[] = CUTS.slice(0, 8).reduce<number[]>((acc, _, i) => {
  acc.push(i === 0 ? LEAD : acc[i - 1] + (CUTS[i] - CUTS[i - 1]) + GAPS[i - 1]);
  return acc;
}, []);
export const LINE_LEN = CUTS.slice(1).map((c, i) => c - CUTS[i]);
export const TOTAL_SECONDS = LINE_AT[7] + LINE_LEN[7] + TAIL;
export const TOTAL_FRAMES = Math.round(TOTAL_SECONDS * FPS);

export const LINES = [
  'Payday again. Twelve salaries, and one very long spreadsheet.',
  "With JantaHR, the month's payroll takes minutes, not your whole weekend.",
  'PF, ESI, professional tax and TDS come off every salary, worked out for you.',
  "Approve the run, and each payslip lands on your team's phones.",
  "Leave requests come to you too. One tap, and it's approved.",
  'Every deadline, salary, TDS, PF and ESI, sits on one calendar, and gets ticked off as you file.',
  'Payroll is free for up to ten employees. Bigger teams pay from ₹49 per employee a month.',
  "Moving from spreadsheets? We'll set it up for you, free. Start today at jantahr.devshipit.com.",
];

/** [word, start in the original take]. Letters of PF, ESI, TDS and JantaHR are spelled for the voice. */
const W: [string, number][] = [
  ['Payday', 0], ['again.', 0.4], ['Twelve', 1.12], ['salaries,', 1.52], ['and', 2.32], ['one', 2.48], ['very', 2.96], ['long', 3.36], ['spreadsheet.', 3.6],
  ['With', 4.72], ['Janta', 4.92], ['H', 5.36], ['R,', 5.52], ['the', 5.88], ["month's", 6], ['payroll', 6.4], ['takes', 6.72], ['minutes,', 7.12], ['not', 7.84], ['your', 8.08], ['whole', 8.24], ['weekend.', 8.48],
  ['P', 9.48], ['F,', 9.76], ['E', 10.08], ['S', 10.32], ['I,', 10.56], ['professional', 11.32], ['tax', 11.68], ['and', 12.08], ['T', 12.24], ['D', 12.4], ['S', 12.64], ['come', 12.88], ['off', 13.12], ['every', 13.36], ['salary,', 13.76], ['worked', 14.6], ['out', 14.8], ['for', 14.96], ['you.', 15.2],
  ['Approve', 15.76], ['the', 16.16], ['run,', 16.24], ['and', 16.76], ['each', 16.96], ['payslip', 17.2], ['lands', 17.76], ['on', 18.04], ['your', 18.16], ["team's", 18.32], ['phones.', 18.64],
  ['Leave', 19.44], ['requests', 19.88], ['come', 20.24], ['to', 20.44], ['you', 20.56], ['too.', 20.72], ['One', 21.36], ['tap,', 21.6], ['and', 22.04], ["it's", 22.16], ['approved.', 22.32],
  ['Every', 23.28], ['deadline,', 23.68], ['salary,', 24.56], ['T', 25.04], ['D', 25.2], ['S,', 25.44], ['P', 25.76], ['F', 26], ['and', 26.32], ['E', 26.56], ['S', 26.72], ['I,', 26.88], ['sits', 27.28], ['on', 27.56], ['one', 27.76], ['calendar,', 28], ['and', 28.72], ['gets', 28.92], ['ticked', 29.12], ['off', 29.36], ['as', 29.68], ['you', 29.92], ['file.', 30.16],
  ['Payroll', 30.84], ['is', 31.2], ['free', 31.36], ['for', 31.6], ['up', 31.76], ['to', 31.96], ['ten', 32.16], ['employees.', 32.56], ['Bigger', 33.28], ['teams', 33.52], ['pay', 33.92], ['from', 34.2], ['forty-nine', 34.44], ['rupees', 34.8], ['per', 35.2], ['employee', 35.44], ['a', 35.92], ['month.', 36.08],
  ['Moving', 36.8], ['from', 37.12], ['spreadsheets?', 37.28], ["We'll", 38.28], ['set', 38.56], ['it', 38.68], ['up', 38.8], ['for', 38.96], ['you,', 39.12], ['free.', 39.68], ['Start', 40.56], ['today,', 40.88], ['at', 41.32], ['Janta', 41.48], ['H', 41.84], ['R', 42.08], ['dot', 42.28], ['dev', 42.48], ['ship', 42.8], ['it', 42.96], ['dot', 43.12], ['com.', 43.36],
];

const lineOf = (t: number) => CUTS.findIndex((c, i) => t >= c && t < CUTS[i + 1]);
/** Video seconds of a moment in the original take. */
export const vt = (t: number) => { const l = lineOf(t); return LINE_AT[l] + (t - CUTS[l]); };
/** Frame at which the n-th (0-based) occurrence of `word` (case-insensitive, punctuation ignored) is spoken. */
export const wf = (word: string, nth = 0, lead = 0.12) => {
  const k = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');
  const hits = W.filter(([w]) => k(w) === k(word));
  if (!hits[nth]) throw new Error(`no word ${word} #${nth}`);
  return Math.round((vt(hits[nth][1]) - lead) * FPS);
};
export const lineFrame = (i: number) => Math.round(LINE_AT[i] * FPS);
