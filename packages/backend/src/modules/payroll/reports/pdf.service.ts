import { salaryTdsLaw } from '../engine/tax-forms';
import { Injectable } from '@nestjs/common';
import { amountInWords } from '../../../common/utils/money';
import { addressLine, amountBox, createDoc, detailGrid, footer, header, longDate, masked, money, MONTHS, note, sectionLabel, table } from '../../../common/pdf/layout';

export interface PayslipData {
  company: { name: string; legalName?: string | null; address?: string | null; city?: string | null; state?: string | null; pincode?: string | null; pan?: string | null; logo?: Buffer | null; pfCode?: string | null };
  employee: { code: string; name: string; department?: string | null; designation?: string | null; doj: string; pan?: string | null; uan?: string | null; bank?: string | null; account?: string | null; location?: string | null };
  month: number;
  year: number;
  paymentDays: number;
  totalDays: number;
  lop: number;
  /** In payslip order (see slip-order.ts). `fullAmount` is the monthly rate; one-off lines have none. */
  earnings: { name: string; amount: number; fullAmount?: number | null }[];
  deductions: { name: string; amount: number }[];
  gross: number;
  totalDeductions: number;
  net: number;
  employer: { pf: number; esi: number };
  regime: string;
  /** When the PDF was made, printed in the footer (defaults to now). */
  generatedAt?: Date;
  /** false leaves out the "Made with JantaHR" line (the self-hosted edition). */
  credit?: boolean;
}

/** "4 Dec 2026, 12:18 pm IST" */
function istStamp(d: Date): string {
  const t = new Date(d.getTime() + 5.5 * 3600e3);
  const h = t.getUTCHours();
  const mm = String(t.getUTCMinutes()).padStart(2, '0');
  return `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()].slice(0, 3)} ${t.getUTCFullYear()}, ${h % 12 || 12}:${mm} ${h < 12 ? 'am' : 'pm'} IST`;
}

/** Payslips are printed, forwarded to banks and landlords and shared on WhatsApp: each one says what made it. */
export const PAYSLIP_CREDIT = { text: 'Made with JantaHR · HR and payroll, free for small teams · jantahr.devshipit.com', url: 'https://jantahr.devshipit.com/?utm_source=payslip&utm_medium=pdf' };

const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ''));

@Injectable()
export class PdfService {
  async payslip(d: PayslipData): Promise<Buffer> {
    const period = `${MONTHS[d.month - 1]} ${d.year}`;
    const { doc, done } = createDoc(`Payslip ${period} - ${d.employee.name}`);

    let y = header(doc, {
      name: d.company.legalName || d.company.name,
      address: addressLine([d.company.address, d.company.city, d.company.state, d.company.pincode]),
      logo: d.company.logo,
      lines: d.company.pfCode ? [`PF establishment code ${d.company.pfCode}`] : undefined,
      title: 'Payslip',
      subtitle: `For the month of ${period}`,
    });

    y = detailGrid(doc, y, [
      ['Employee name', d.employee.name], ['Employee ID', d.employee.code],
      ['Designation', d.employee.designation], ['Department', d.employee.department],
      ['Date of joining', longDate(d.employee.doj)], ['Work location', d.employee.location],
      ['Pay period', `1 ${MONTHS[d.month - 1].slice(0, 3)} - ${d.totalDays} ${MONTHS[d.month - 1].slice(0, 3)} ${d.year}`], ['Paid days', `${days(d.paymentDays)} of ${d.totalDays}`],
      ['LOP days', days(d.lop)], ['Tax regime', d.regime === 'NEW' ? 'New regime' : 'Old regime'],
      ['PAN', masked(d.employee.pan)], ['UAN', d.employee.uan],
      ['Bank', d.employee.bank], ['Bank account', masked(d.employee.account)],
    ]);

    // earnings and deductions side by side, like every Indian payslip; with the monthly rate beside what was earned, so
    // loss of pay or a part month is visible line by line (slips made before rates were stored show the earned amount only)
    const showRate = d.earnings.some((e) => e.fullAmount !== null && e.fullAmount !== undefined);
    const n = Math.max(d.earnings.length, d.deductions.length, 1);
    const rows: { cells: string[]; bold?: boolean }[] = [];
    for (let i = 0; i < n; i++) {
      const e = d.earnings[i];
      const de = d.deductions[i];
      const left = showRate
        ? [e?.name ?? '', e && e.fullAmount !== null && e.fullAmount !== undefined ? money(e.fullAmount) : '', e ? money(e.amount) : '']
        : [e?.name ?? '', e ? money(e.amount) : ''];
      rows.push({ cells: [...left, de?.name ?? (i === 0 ? 'No deductions' : ''), de ? money(de.amount) : ''] });
    }
    const rateTotal = d.earnings.reduce((t, e) => t + (e.fullAmount ?? 0), 0);
    rows.push({ cells: [...(showRate ? ['Gross earnings', money(rateTotal), money(d.gross)] : ['Gross earnings', money(d.gross)]), 'Total deductions', money(d.totalDeductions)], bold: true });
    y = table(doc, y, showRate
      ? [
        { label: 'Earnings', width: 0.25 }, { label: 'Rate (Rs.)', width: 0.13, align: 'right' }, { label: 'Earned (Rs.)', width: 0.14, align: 'right' },
        { label: 'Deductions', width: 0.31 }, { label: 'Amount (Rs.)', width: 0.17, align: 'right' },
      ]
      : [
        { label: 'Earnings', width: 0.32 }, { label: 'Amount (Rs.)', width: 0.18, align: 'right' },
        { label: 'Deductions', width: 0.32 }, { label: 'Amount (Rs.)', width: 0.18, align: 'right' },
      ], rows, { dividers: [showRate ? 3 : 2] });
    if (showRate) y = note(doc, y - 6, 'Rate is the full monthly amount in the salary structure; Earned is what was paid for the days worked this month.');

    // the slip pays the rounded figure; say so when it differs from gross minus deductions
    const exact = Math.round((d.gross - d.totalDeductions) * 100) / 100;
    const rounding = Math.round((d.net - exact) * 100) / 100;
    y = amountBox(doc, y, `Net pay for ${period}`, `Rs. ${money(d.net)}`, amountInWords(d.net));
    if (rounding) y = note(doc, y - 6, `Gross earnings less total deductions is Rs. ${money(exact)}; net pay is rounded to the nearest rupee (${rounding > 0 ? '+' : '-'}Rs. ${money(Math.abs(rounding))}).`);

    if (d.employer.pf || d.employer.esi) {
      y = sectionLabel(doc, y, 'Employer contributions (not part of net pay)');
      const er: { cells: string[] }[] = [];
      if (d.employer.pf) er.push({ cells: ['Provident Fund (employer share, EPF + EPS)', money(d.employer.pf)] });
      if (d.employer.esi) er.push({ cells: ['ESI (employer share)', money(d.employer.esi)] });
      y = table(doc, y, [{ label: 'Contribution', width: 0.82 }, { label: 'Amount (Rs.)', width: 0.18, align: 'right' }], er);
    }

    footer(doc, `${d.employee.name} (${d.employee.code}), ${period}. Generated ${istStamp(d.generatedAt ?? new Date())}; no signature required.`, { credit: d.credit === false ? undefined : PAYSLIP_CREDIT });
    doc.end();
    return done;
  }

  async form16Summary(d: {
    company: { name: string; tan?: string | null; pan?: string | null; address?: string | null; logo?: Buffer | null };
    employee: { code: string; name: string; pan?: string | null };
    fy: string;
    regime: string;
    rows: [string, number][];
    grossSalary: number;
    taxable: number;
    taxOnIncome: number;
    rebate: number;
    surcharge: number;
    cess: number;
    totalTax: number;
    tdsDeducted: number;
  }): Promise<Buffer> {
    const law = salaryTdsLaw(parseInt(String(d.fy).slice(0, 4), 10));
    const { doc, done } = createDoc(`Tax statement ${d.fy} - ${d.employee.name}`);
    let y = header(doc, {
      name: d.company.name,
      address: d.company.address ?? undefined,
      logo: d.company.logo,
      title: 'Annual tax statement',
      subtitle: `${law.yearLabel} ${d.fy}`,
      meta: [`${law.certificate} salary summary`],
    });

    y = detailGrid(doc, y, [
      ['Employer', d.company.name], ['Employee', d.employee.name],
      ['Employer TAN', d.company.tan], ['Employee ID', d.employee.code],
      ['Employer PAN', d.company.pan], ['Employee PAN', d.employee.pan],
      ['Tax regime', d.regime === 'NEW' ? 'New regime' : 'Old regime'], ['Law', `${law.act}, ${law.section}`],
    ]);

    const balance = d.totalTax - d.tdsDeducted;
    const rows: { cells: string[]; bold?: boolean; muted?: boolean }[] = [
      { cells: ['Gross salary', money(d.grossSalary)], bold: true },
      ...d.rows.map(([k, v]) => ({ cells: [`Less: ${k}`, money(v)] })),
      { cells: ['Total taxable income', money(d.taxable)], bold: true },
      { cells: ['Tax on total income', money(d.taxOnIncome)] },
      ...(d.rebate ? [{ cells: ['Less: rebate u/s 87A (incl. marginal relief)', money(d.rebate)] }] : []),
      ...(d.surcharge ? [{ cells: ['Add: surcharge', money(d.surcharge)] }] : []),
      { cells: ['Add: health and education cess (4%)', money(d.cess)] },
      { cells: ['Total tax payable', money(d.totalTax)], bold: true },
      { cells: ['Tax deducted at source (TDS)', money(d.tdsDeducted)] },
      { cells: [balance > 0 ? 'Balance tax payable' : balance < 0 ? 'Excess deducted (refund claimable)' : 'Balance', money(Math.abs(balance))], bold: true },
    ];
    y = table(doc, y, [{ label: 'Particulars', width: 0.78 }, { label: 'Amount (Rs.)', width: 0.22, align: 'right' }], rows);
    note(doc, y, `Computed from processed payroll and the employee's declared investments. This is not the official ${law.certificate}: that certificate is downloaded from TRACES after the ${law.quarterlyReturn} return is filed.`);

    footer(doc, `${d.employee.name} (${d.employee.code}), ${law.yearLabel} ${d.fy}. Computer-generated statement; no signature required.`);
    doc.end();
    return done;
  }
}
