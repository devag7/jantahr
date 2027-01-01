import { PayslipData, PdfService, PAYSLIP_CREDIT } from './pdf.service';

const slip: PayslipData = {
  company: { name: 'Kaveri Foods', legalName: null, address: null, city: 'Mysuru', state: 'Karnataka', pincode: null },
  employee: { code: 'E1', name: 'Meenakshi Iyer', department: null, designation: null, doj: '2025-04-01', pan: null, uan: null, account: null, bank: null, location: null },
  month: 11, year: 2026, paymentDays: 30, totalDays: 30, lop: 0,
  earnings: [{ name: 'Basic Salary', amount: 20000, fullAmount: 20000 }],
  deductions: [{ name: 'Professional Tax', amount: 200 }],
  gross: 20000, totalDeductions: 200, net: 19800, employer: { pf: 0, esi: 0 }, regime: 'NEW',
};
const linkTo = (pdf: Buffer, url: string) => pdf.toString('latin1').includes(`/URI (${url})`);

describe('the "Made with JantaHR" line on payslips', () => {
  const pdf = new PdfService();

  it('links every payslip to the site', async () => {
    expect(linkTo(await pdf.payslip(slip), PAYSLIP_CREDIT.url)).toBe(true);
  });

  it('is left off when asked (the self-hosted edition)', async () => {
    const buf = await pdf.payslip({ ...slip, credit: false });
    expect(linkTo(buf, PAYSLIP_CREDIT.url)).toBe(false);
    expect(buf.toString('latin1')).not.toContain('/URI (');
  });

  it('keeps a one-page payslip on one page', async () => {
    const pages = (await pdf.payslip(slip)).toString('latin1').match(/\/Type \/Page\b/g) ?? [];
    expect(pages).toHaveLength(1);
  });
});
