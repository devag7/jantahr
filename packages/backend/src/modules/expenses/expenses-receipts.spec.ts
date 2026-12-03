import { ownReceipt } from './expenses.service';

const owner = { employeeId: 'emp1', companyId: 'co1', userId: 'u1' };

describe('ownReceipt', () => {
  it('accepts a proxy upload in the claimant’s receipts folder (self-hosted, local)', () => {
    expect(ownReceipt('receipts/emp1/3f2a.pdf', owner)).toBe(true);
  });

  it('accepts a direct upload signed for the claimant (the default on Vercel)', () => {
    expect(ownReceipt('uploads/c/co1/u/u1/3f2a.jpg', owner)).toBe(true);
  });

  it('refuses another employee’s or another user’s files', () => {
    expect(ownReceipt('receipts/emp2/3f2a.pdf', owner)).toBe(false);
    expect(ownReceipt('uploads/c/co1/u/u2/3f2a.jpg', owner)).toBe(false);
    expect(ownReceipt('uploads/c/co2/u/u1/3f2a.jpg', owner)).toBe(false);
  });

  it('refuses prefix tricks and path traversal', () => {
    expect(ownReceipt('receipts/emp10/3f2a.pdf', owner)).toBe(false);
    expect(ownReceipt('uploads/c/co1/u/u10/3f2a.jpg', owner)).toBe(false);
    expect(ownReceipt('receipts/emp1/../emp2/3f2a.pdf', owner)).toBe(false);
    expect(ownReceipt('uploads/c/co1/u/u1/../../u2/x.pdf', owner)).toBe(false);
    expect(ownReceipt('documents/emp1/payslip.pdf', owner)).toBe(false);
  });
});
