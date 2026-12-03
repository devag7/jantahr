/**
 * Renders every PDF the API produces from made-up data, including the awkward cases (long names, no deductions,
 * 30+ components, crore amounts, a company with no address), so a layout change can be looked at before it ships.
 *   pnpm --filter jantahr-backend exec ts-node scripts/render-pdf-samples.ts /tmp/pdf-samples
 * then e.g. `pdftoppm -r 80 -png /tmp/pdf-samples/payslip.pdf /tmp/pdf-samples/payslip` (poppler) to look at them.
 * Fixture data only: no database, no network.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BillingInvoice } from '@prisma/client';
import { PayslipData, PdfService } from '../src/modules/payroll/reports/pdf.service';
import { invoicePdf } from '../src/modules/billing/invoice-pdf';
import { letterPdf } from '../src/modules/lifecycle/letter-pdf';

const out = process.argv[2] || 'pdf-samples';
mkdirSync(out, { recursive: true });
const pdf = new PdfService();

const company = { name: 'Sahyadri Softworks', legalName: 'Sahyadri Softworks Private Limited', address: '4th Floor, Kalpataru Tower, Bandra Kurla Complex', city: 'Mumbai', state: 'Maharashtra', pincode: '400051', pan: 'AAACS1234K', pfCode: 'MHBAN0012345000' };
const base: PayslipData = {
  company,
  employee: { code: 'EMP005', name: 'Vikram Singh', department: 'Engineering', designation: 'Senior Software Engineer', doj: '2023-08-16', pan: '******005E', uan: '100200300405', bank: 'HDFC Bank', account: '**********6005', location: 'Mumbai' },
  month: 11, year: 2026, paymentDays: 29.5, totalDays: 30, lop: 0.5,
  // half a day of loss of pay: Rate is the monthly figure, Earned is 29.5/30 of it
  earnings: [{ name: 'Basic Salary', amount: 100956, fullAmount: 102667 }, { name: 'House Rent Allowance', amount: 40383, fullAmount: 41067 }, { name: 'Conveyance Allowance', amount: 1573, fullAmount: 1600 }, { name: 'Special Allowance', amount: 51194, fullAmount: 52062 }],
  deductions: [{ name: 'Provident Fund (Employee)', amount: 3000 }, { name: 'Professional Tax', amount: 200 }, { name: 'Income Tax (TDS)', amount: 35797 }],
  gross: 194106, totalDeductions: 38997, net: 155109, employer: { pf: 3000, esi: 0 }, regime: 'OLD',
};

const many = Array.from({ length: 34 }, (_, i) => ({ name: i % 7 === 0 ? `Project completion and client delivery incentive, phase ${i + 1} (taxable, paid with arrears)` : `Allowance ${i + 1}`, amount: 1234.5 * (i + 1) }));
const manyGross = many.reduce((t, e) => t + e.amount, 0);

async function main() {
  const jobs: [string, Promise<Buffer>][] = [
    ['payslip', pdf.payslip(base)],
    // a slip generated before monthly rates were stored: the old two-column layout
    ['payslip-without-rates', pdf.payslip({ ...base, company: { ...company, pfCode: null }, earnings: base.earnings.map(({ name, amount }) => ({ name, amount })) })],
    ['payslip-edge-long-name-no-deductions', pdf.payslip({
      ...base,
      company: { name: 'Shri Venkateshwara Agro Processing and Cold Storage Industries Private Limited', legalName: null, address: null, city: null, state: null, pincode: null },
      employee: { ...base.employee, name: 'Anantharamakrishnan Venkatasubramanian Iyengar Parthasarathy', designation: 'Assistant Manager, Quality Assurance and Regulatory Compliance', department: null, pan: null, uan: null, bank: null, account: null, location: null },
      deductions: [], totalDeductions: 0, gross: 25000.4, net: 25000, earnings: [{ name: 'Basic Salary', amount: 15000 }, { name: 'Special Allowance', amount: 10000.4 }],
      employer: { pf: 0, esi: 0 }, paymentDays: 30, lop: 0,
    })],
    ['payslip-edge-many-components-crore', pdf.payslip({
      ...base, earnings: [{ name: 'Basic Salary', amount: 12500000 }, ...many], gross: 12500000 + manyGross,
      deductions: [...base.deductions, { name: 'Labour Welfare Fund', amount: 12 }, { name: 'Salary advance recovery', amount: 5000 }],
      totalDeductions: 38997 + 5012, net: Math.round(12500000 + manyGross - 44009), employer: { pf: 1800, esi: 812.5 },
    })],
    ['tax-statement', pdf.form16Summary({
      company: { name: company.legalName, tan: 'MUMS12345A', pan: company.pan, address: 'Bandra Kurla Complex, Mumbai, Maharashtra, 400051' },
      employee: { code: 'EMP005', name: 'Vikram Singh', pan: 'ABCPS1234E' }, fy: '2026-27', regime: 'OLD',
      rows: [['Standard deduction', 50000], ['Professional tax', 2400], ['Section 80C (incl. PF)', 150000], ['HRA exemption (10(13A))', 180000]],
      grossSalary: 2329272, taxable: 1946872, taxOnIncome: 396562, rebate: 0, surcharge: 0, cess: 15862, totalTax: 412424, tdsDeducted: 429564,
    })],
  ];
  const inv = (o: Partial<BillingInvoice>) => ({
    id: 'x', companyId: 'c', number: 'JHR/2026-27/0042', plan: 'STANDARD', cycle: 'ANNUAL', seats: 48, buyerName: 'Sahyadri Softworks Private Limited',
    buyerGstin: '27AAACS1234K1Z5', buyerState: 'Maharashtra', taxablePaise: 4790400, igstPaise: 0, cgstPaise: 431136, sgstPaise: 431136, totalPaise: 5652672,
    provider: 'razorpay', providerPaymentId: 'pay_Q1w2E3r4T5y6U7', issuedAt: new Date('2026-12-03'), periodStart: new Date('2026-12-03'), periodEnd: new Date('2027-12-02'),
    createdAt: new Date(), ...o,
  }) as unknown as BillingInvoice;
  const seller = { name: 'DevShipIt', address: 'Pune, Maharashtra', state: 'Maharashtra', gstin: '27ABCDE1234F1Z5', sac: '998314' };
  jobs.push(['invoice-gst', invoicePdf(inv({}), seller)]);
  jobs.push(['invoice-igst', invoicePdf(inv({ buyerState: 'Karnataka', buyerGstin: null, cgstPaise: 0, sgstPaise: 0, igstPaise: 862272 }), seller)]);
  jobs.push(['invoice-unregistered', invoicePdf(inv({ cgstPaise: 0, sgstPaise: 0, totalPaise: 4790400, buyerGstin: null }), { ...seller, gstin: '' })]);
  const letterEmp = { name: 'Neha Kulkarni', code: 'EMP011', designation: 'Product Designer', department: 'Design', dateOfJoining: new Date('2022-04-11'), lastWorkingDate: new Date('2026-12-31') };
  jobs.push(['relieving-letter', letterPdf({ kind: 'relieving', company, employee: letterEmp, issuedOn: new Date('2026-12-31') })]);
  jobs.push(['experience-certificate', letterPdf({ kind: 'experience', company, employee: letterEmp, issuedOn: new Date('2026-12-31') })]);
  // with a company logo: pass a PNG or JPEG path as the second argument
  const logoPath = process.argv[3];
  if (logoPath) {
    const logo = readFileSync(logoPath);
    jobs.push(['payslip-with-logo', pdf.payslip({ ...base, company: { ...company, logo } })]);
    jobs.push(['relieving-letter-with-logo', letterPdf({ kind: 'relieving', company: { ...company, logo }, employee: letterEmp, issuedOn: new Date('2026-12-31') })]);
  }

  for (const [name, p] of jobs) {
    const buf = await p;
    writeFileSync(join(out, `${name}.pdf`), buf);
    console.log(`${name}.pdf  ${buf.length} bytes`);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
