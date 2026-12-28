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
export const LEAVE = { name: 'Ananya Reddy', kind: 'Casual leave', when: 'Mon, 4 Jan', length: 'Half day' };
export const DEADLINES = [
  { day: '7', dow: 'Thu', what: 'Salaries paid', note: 'December' },
  { day: '7', dow: 'Thu', what: 'TDS deposited', note: 'Challan saved' },
  { day: '15', dow: 'Fri', what: 'PF ECR filed', note: 'December' },
  { day: '15', dow: 'Fri', what: 'ESI paid', note: 'December' },
];

/** ₹ with Indian digit grouping. */
export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

// guard: the run's figures must add up
const sum = STAFF.reduce((s, x) => s + x.gross, 0);
if (sum !== RUN.gross || RUN.gross - RUN.pf - RUN.esi - RUN.pt - RUN.tds !== RUN.net) throw new Error('demo payroll does not add up');
if (SLIP.basic + SLIP.hra + SLIP.special !== SLIP.gross || SLIP.gross - SLIP.pf - SLIP.esi - SLIP.pt !== SLIP.net) throw new Error('demo payslip does not add up');
