/**
 * Dummy company for the demo: a 12-person electronics shop in Pune (Maharashtra), December 2026 payroll.
 * Every figure adds up and follows the rules the app applies: PF at 12% of basic (60% of gross) capped at a
 * ₹15,000 wage, ESI at 0.75% for gross up to ₹21,000 rounded up, Maharashtra PT ₹200 (women above ₹25,000 only),
 * TDS under the new regime (only Vikram's salary is taxable).
 */
export const COMPANY = 'Sharma Electronics';
export const MONTH = 'December 2026';

export const STAFF: { name: string; gross: number }[] = [
  { name: 'Rahul Patil', gross: 21000 },
  { name: 'Ananya Reddy', gross: 34000 },
  { name: 'Imran Shaikh', gross: 18500 },
  { name: 'Kavya Iyer', gross: 52000 },
  { name: 'Suresh Yadav', gross: 16000 },
  { name: 'Neha Joshi', gross: 41000 },
  { name: 'Arjun Mehta', gross: 68000 },
  { name: 'Pooja Nair', gross: 27500 },
  { name: 'Vikram Singh', gross: 145000 },
  { name: 'Meera Das', gross: 19000 },
  { name: 'Farhan Khan', gross: 46000 },
  { name: 'Deepa Rao', gross: 48000 },
];

export const RUN = { gross: 536000, pf: 19764, esi: 560, pt: 2200, tds: 11527, net: 501949 };
export const SLIP = { name: 'Rahul Patil', basic: 12600, hra: 5040, special: 3360, gross: 21000, pf: 1512, esi: 158, pt: 200, net: 19130 };
export const LEAVE = { name: 'Ananya Reddy', code: 'EMP002', kind: 'Casual Leave', days: '0.5 days', when: 'Mon, 4 Jan 2027', reason: 'Family function' };
export const DEADLINES = [
  { day: '7', dow: 'Thu', what: 'Salaries paid', note: 'December' },
  { day: '7', dow: 'Thu', what: 'TDS deposited', note: 'Challan saved' },
  { day: '15', dow: 'Fri', what: 'PF ECR filed', note: 'December' },
  { day: '15', dow: 'Fri', what: 'ESI paid', note: 'December' },
];

/** Every line of the run, by the same rules (PF covers the shop voluntarily: under 20 staff it is optional). */
export const ROWS = [
  { name: 'Rahul Patil', gross: 21000, pf: 1512, esi: 158, pt: 200, tds: 0, net: 19130 },
  { name: 'Ananya Reddy', gross: 34000, pf: 1800, esi: 0, pt: 200, tds: 0, net: 32000 },
  { name: 'Imran Shaikh', gross: 18500, pf: 1332, esi: 139, pt: 200, tds: 0, net: 16829 },
  { name: 'Kavya Iyer', gross: 52000, pf: 1800, esi: 0, pt: 200, tds: 0, net: 50000 },
  { name: 'Suresh Yadav', gross: 16000, pf: 1152, esi: 120, pt: 200, tds: 0, net: 14528 },
  { name: 'Neha Joshi', gross: 41000, pf: 1800, esi: 0, pt: 200, tds: 0, net: 39000 },
  { name: 'Arjun Mehta', gross: 68000, pf: 1800, esi: 0, pt: 200, tds: 0, net: 66000 },
  { name: 'Pooja Nair', gross: 27500, pf: 1800, esi: 0, pt: 200, tds: 0, net: 25500 },
  { name: 'Vikram Singh', gross: 145000, pf: 1800, esi: 0, pt: 200, tds: 11527, net: 131473 },
  { name: 'Meera Das', gross: 19000, pf: 1368, esi: 143, pt: 0, tds: 0, net: 17489 },
  { name: 'Farhan Khan', gross: 46000, pf: 1800, esi: 0, pt: 200, tds: 0, net: 44000 },
  { name: 'Deepa Rao', gross: 48000, pf: 1800, esi: 0, pt: 200, tds: 0, net: 46000 },
];

/** ₹ with Indian digit grouping. */
export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

// guard: the run's figures must add up
const sum = STAFF.reduce((s, x) => s + x.gross, 0);
if (sum !== RUN.gross || RUN.gross - RUN.pf - RUN.esi - RUN.pt - RUN.tds !== RUN.net) throw new Error('demo payroll does not add up');
if (SLIP.basic + SLIP.hra + SLIP.special !== SLIP.gross || SLIP.gross - SLIP.pf - SLIP.esi - SLIP.pt !== SLIP.net) throw new Error('demo payslip does not add up');

const t = (k: 'gross' | 'pf' | 'esi' | 'pt' | 'tds' | 'net') => ROWS.reduce((a, r) => a + r[k], 0);
if (t('gross') !== RUN.gross || t('pf') !== RUN.pf || t('esi') !== RUN.esi || t('pt') !== RUN.pt || t('tds') !== RUN.tds || t('net') !== RUN.net) throw new Error('demo rows do not add up');
