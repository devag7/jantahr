import { orderDeductions, orderEarnings } from './slip-order';

const names = (l: { name: string }[]) => l.map((x) => x.name);

describe('payslip line order', () => {
  it('earnings: Basic, DA, HRA, allowances, Special Allowance, one-off pay, reimbursement', () => {
    const lines = [
      { name: 'Expense Reimbursement', componentType: 'REIMBURSEMENT', sortOrder: 24 },
      { name: 'Special Allowance', abbr: 'SPL', componentType: 'ALLOWANCE', sortOrder: 3 },
      { name: 'Performance Bonus', componentType: 'ADDITIONAL', sortOrder: 20 },
      { name: 'House Rent Allowance', componentType: 'HRA', sortOrder: 2 },
      { name: 'Conveyance Allowance', componentType: 'ALLOWANCE', sortOrder: 5 },
      { name: 'Dearness Allowance', componentType: 'DA', sortOrder: 4 },
      { name: 'Basic Salary', componentType: 'BASIC', sortOrder: 1 },
    ];
    expect(names(orderEarnings(lines))).toEqual([
      'Basic Salary', 'Dearness Allowance', 'House Rent Allowance', 'Conveyance Allowance', 'Special Allowance', 'Performance Bonus', 'Expense Reimbursement',
    ]);
  });

  it('a custom component with no type comes after the fixed pay and before one-off pay', () => {
    const lines = [
      { name: 'Performance Bonus', componentType: 'ADDITIONAL', sortOrder: 20 },
      { name: 'Shift Allowance', componentType: null, sortOrder: 9 },
      { name: 'Special Allowance', componentType: 'ALLOWANCE', sortOrder: 3 },
      { name: 'Basic Salary', componentType: 'BASIC', sortOrder: 1 },
    ];
    expect(names(orderEarnings(lines))).toEqual(['Basic Salary', 'Special Allowance', 'Shift Allowance', 'Performance Bonus']);
  });

  it('deductions: PF, ESI, PT, LWF, TDS, loan, other recoveries', () => {
    const lines = [
      { name: 'Income Tax (TDS)', componentType: 'TDS', sortOrder: 54 },
      { name: 'Other Recovery', componentType: 'ADDITIONAL', sortOrder: 56 },
      { name: 'Professional Tax', componentType: 'PT', sortOrder: 52 },
      { name: 'Loan / Advance Recovery', componentType: 'LOAN', sortOrder: 55 },
      { name: 'Provident Fund (Employee)', componentType: 'PF', sortOrder: 50 },
      { name: 'Employee State Insurance', componentType: 'ESI', sortOrder: 51 },
      { name: 'Labour Welfare Fund', componentType: 'LWF', sortOrder: 53 },
    ];
    expect(names(orderDeductions(lines))).toEqual([
      'Provident Fund (Employee)', 'Employee State Insurance', 'Professional Tax', 'Labour Welfare Fund', 'Income Tax (TDS)', 'Loan / Advance Recovery', 'Other Recovery',
    ]);
  });

  it('does not change the array it is given', () => {
    const lines = [{ name: 'Special Allowance', componentType: 'ALLOWANCE' }, { name: 'Basic Salary', componentType: 'BASIC' }];
    orderEarnings(lines);
    expect(names(lines)).toEqual(['Special Allowance', 'Basic Salary']);
  });
});
