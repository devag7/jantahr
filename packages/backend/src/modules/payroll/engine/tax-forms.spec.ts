import { salaryTdsLaw } from './tax-forms';

describe('salary TDS form names', () => {
  // Income Tax Department FAQ "Form No. 138 (Earlier Form No. 24Q)": the quarterly salary TDS statement under the
  // Income-tax Rules, 2026. Form No. 143 is the TCS statement (earlier 27EQ), never the salary return.
  it('names the quarterly salary TDS return Form 138 from tax year 2026-27', () => {
    expect(salaryTdsLaw(2026).quarterlyReturn).toBe('Form 138');
    expect(salaryTdsLaw(2027).quarterlyReturn).toBe('Form 138');
  });

  it('keeps Form 24Q for earlier years', () => {
    expect(salaryTdsLaw(2025).quarterlyReturn).toBe('Form 24Q');
  });
});
