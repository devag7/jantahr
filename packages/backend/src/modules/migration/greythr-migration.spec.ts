import { readFileSync } from 'fs';
import { join } from 'path';
import { deflateRawSync } from 'zlib';
import { findHeaderRow, mapColumns, normaliseHeader } from './columns';
import { fromExponent, isEmail, parseAadhaar, parseBankAccount, parseDate, parseEsi, parseIfsc, parseManagerRef, parsePan, parsePhone, parseState, parseUan, splitName, stateFromLocation } from './normalise';
import { buildPlan, PlanContext, resolveLeaveType, SheetInput } from './plan';
import { elements, MAX_SHEET_COLUMNS, readSpreadsheet } from './spreadsheet';

// All people, companies and numbers in these tests and fixtures are made up.
const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name));
const sheet = (kind: SheetInput['kind'], name: string): SheetInput => ({ kind, fileName: name, rows: readSpreadsheet(name, fixture(name)) });
const csv = (kind: SheetInput['kind'], text: string, mapping?: Record<string, string>): SheetInput => ({ kind, fileName: `${kind}.csv`, rows: readSpreadsheet(`${kind}.csv`, Buffer.from(text)), mapping });

const LEAVE_TYPES = [
  { id: 'lt-cl', name: 'Casual Leave', isLWP: false, isEarnedLeave: false },
  { id: 'lt-pl', name: 'Privilege Leave', isLWP: false, isEarnedLeave: true },
  { id: 'lt-sl', name: 'Sick Leave', isLWP: false, isEarnedLeave: false },
  { id: 'lt-ml', name: 'Maternity Leave', isLWP: false, isEarnedLeave: false },
  { id: 'lt-lwp', name: 'Leave Without Pay', isLWP: true, isEarnedLeave: false },
];
const ctx = (over: Partial<PlanContext> = {}): PlanContext => ({
  today: '2026-12-03', employees: [], departments: ['Engineering'], designations: [], leaveTypes: LEAVE_TYPES,
  structures: [{ id: 'st-1', name: 'Standard', isActive: true }], seats: { limit: null, used: 0 }, ...over,
});

// ---- a tiny .xlsx writer, so the reader is tested on a real zip ---------------
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = []; const central: Buffer[] = []; let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text); const data = deflateRawSync(raw); const nm = Buffer.from(name);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(offset, 42);
    locals.push(h, nm, data); central.push(c, nm); offset += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
function xlsx(rows: (string | number | null)[][]): Buffer {
  const strings: string[] = [];
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const col = (i: number) => String.fromCharCode(65 + i);
  const body = rows.map((r, ri) => r.length === 0 ? '' : `<row r="${ri + 1}">${r.map((v, ci) => {
    if (v === null) return '';
    const ref = `${col(ci)}${ri + 1}`;
    if (typeof v === 'number') return `<c r="${ref}"><v>${v}</v></c>`;
    strings.push(v);
    return `<c r="${ref}" t="s"><v>${strings.length - 1}</v></c>`;
  }).join('')}</row>`).join('');
  return zip({
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    'xl/workbook.xml': '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Employees" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml': `<sst>${strings.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join('')}</sst>`,
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${body}</sheetData></worksheet>`,
  });
}

describe('spreadsheet reader', () => {
  it('reads an .xlsx: shared strings, numbers, gaps, Excel row numbers', () => {
    const rows = readSpreadsheet('export.xlsx', xlsx([['Report & title'], [], ['Employee Number', 'Joined On', 'Bank Account No'], ['NDT001', 43466, 50100234567891], ['NDT002', null, '0123']]));
    expect(rows[0]).toEqual(['Report & title']);
    expect(rows[1]).toEqual([]);
    expect(rows[2]).toEqual(['Employee Number', 'Joined On', 'Bank Account No']);
    expect(rows[3]).toEqual(['NDT001', '43466', '50100234567891']);
    expect(rows[4]).toEqual(['NDT002', '', '0123']);
  });
  it('walks tags like Excel writes them, and stops at one that never closes', () => {
    const list = (xml: string, name: string) => [...elements(xml, name)].map((e) => [e.tag, e.body]);
    expect(list('<cols><col min="1"/></cols><c r="A1" t="s"><v>0</v></c><c r="B1"/><c><v>2</v></c>', 'c')).toEqual([['<c r="A1" t="s">', '<v>0</v>'], ['<c r="B1"/>', ''], ['<c>', '<v>2</v>']]);
    expect(list('<si><t>a</t></si><si>', 'si')).toEqual([['<si>', '<t>a</t>']]);
    expect(list('<row>'.repeat(2_000_000), 'row')).toEqual([]);
  });
  it('reads CSV with a BOM and quoted commas', () => {
    expect(readSpreadsheet('a.csv', Buffer.from('﻿Employee Number,Annual CTC\nNDT001,"12,00,000"\n'))).toEqual([['Employee Number', 'Annual CTC'], ['NDT001', '12,00,000']]);
  });
  it('refuses old binary .xls files with a clear message', () => {
    expect(() => readSpreadsheet('old.xls', Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3, 4]))).toThrow(/save as .xlsx or .csv/i);
  });
});

describe('value parsers', () => {
  it.each([
    ['15-Mar-2021', '2021-03-15'], ['15 Mar 2021', '2021-03-15'], ['15/03/2021', '2021-03-15'], ['05/01/2023', '2023-01-05'], ['2021-08-09', '2021-08-09'],
    ['15-Mar-21', '2021-03-15'], ['12-Jun-85', '1985-06-12'], ['43466', '2019-01-01'], ['Sept 5, 2020', '2020-09-05'], ['15.03.2021', '2021-03-15'],
  ])('date %s -> %s', (raw, iso) => expect(parseDate(raw).value).toBe(iso));
  it('refuses impossible and month-first dates', () => {
    expect(parseDate('31-Feb-2021').error).toMatch(/not a real date/);
    expect(parseDate('03/25/2021').error).toMatch(/month-first/);
    expect(parseDate('yesterday').error).toMatch(/DD-MMM-YYYY/);
  });
  it('checks PAN, IFSC, UAN, ESI and spots Excel-mangled numbers', () => {
    expect(parsePan(' abcpr1234k ').value).toBe('ABCPR1234K');
    expect(parsePan('ABCPR12345').error).toMatch(/ABCDE1234F/);
    expect(parsePan('XXXXXX234K').error).toMatch(/masked/);
    expect(parseIfsc('hdfc0001234').value).toBe('HDFC0001234');
    expect(parseIfsc('HDFC1001234').error).toMatch(/11 characters/);
    expect(parseUan('1002 0030 0401').value).toBe('100200300401');
    expect(parseUan('10020030040').error).toMatch(/12 digits/);
    expect(parseUan('1.002E+11').error).toMatch(/Excel/);
    expect(parseEsi('1234567890').value).toBe('1234567890');
    expect(parseUan('NA').value).toBeUndefined();
  });
  it('expands exact exponent-form integers and refuses rounded ones', () => {
    expect(fromExponent('1.00200300401E11')).toEqual({ value: '100200300401' });
    expect(fromExponent('1.002E+11')).toEqual({ rounded: true });
    expect(parseUan('1.00200300401E+11').value).toBe('100200300401');
    expect(parsePhone('9.876500001E9').value).toBe('9876500001');
  });
  it('never echoes a full ID number in a message', () => {
    const a = parseAadhaar('2345 6789 01');
    expect(a.error).toMatch(/12 digits/);
    expect(a.error).not.toContain('2345');
    expect(parseBankAccount('5.01002E+13').error).not.toContain('5.01002');
    expect(parsePan('ABCPR12345').error).toContain('2345');
    expect(parsePan('ABCPR12345').error).not.toContain('ABCPR');
  });
  it('cleans phone numbers, states, names and manager references', () => {
    expect(parsePhone('+91 98765 00002').value).toBe('9876500002');
    expect(parsePhone('09876500002').value).toBe('9876500002');
    expect(parseState('TN').value).toBe('Tamil Nadu');
    expect(parseState('Orissa').value).toBe('Odisha');
    expect(parseState('Narnia').error).toMatch(/not an Indian state/);
    expect(stateFromLocation('Bengaluru')).toBe('Karnataka');
    expect(stateFromLocation('Head Office')).toBeUndefined();
    expect(splitName('Rahul Kumar Sharma')).toEqual({ firstName: 'Rahul', middleName: 'Kumar', lastName: 'Sharma' });
    expect(splitName('Madhavi')).toEqual({ firstName: 'Madhavi', lastName: '' });
    expect(parseManagerRef('Meera Raghavan (NDT001)')).toEqual({ codes: ['NDT001'], name: 'Meera Raghavan' });
    expect(parseManagerRef('NDT006 - Vikram Singh').codes[0]).toBe('NDT006');
  });
});

describe('column mapping', () => {
  it('normalises header variants', () => {
    expect(normaliseHeader("Father's Name")).toBe('fathers name');
    expect(normaliseHeader('Emp. Code')).toBe(normaliseHeader('employee code'));
    expect(normaliseHeader('Bank A/C No.')).toBe('bank a c no');
  });
  it('finds the header under report title rows and maps greytHR names', () => {
    const rows = readSpreadsheet('greythr-employees.csv', fixture('greythr-employees.csv'));
    const h = findHeaderRow(rows, 'employees');
    expect(h).toBe(2);
    const map = mapColumns(rows[h], 'employees');
    expect(map).toMatchObject({ employeeCode: 'Employee Number', fullName: 'Employee Name', dateOfJoining: 'Joined On', email: 'Email', panNumber: 'PAN', uanNumber: 'UAN', esicNumber: 'ESI Number', bankAccountNumber: 'Bank Account No', ifscCode: 'IFSC Code', reportingManager: 'Reporting Manager', location: 'Location' });
  });
  it('finds a leave file header under title rows', () => {
    const rows = readSpreadsheet('l.csv', Buffer.from('Leave Balance As On A Day,,,\nAs on 01-Dec-2026,,,\nEmployee No,Employee Name,PL,CL\nE1,Asha Rao,4,2\n'));
    expect(findHeaderRow(rows, 'leave')).toBe(2);
  });
  it('maps the usual variants and honours corrections', () => {
    const map = mapColumns(['Emp Code', 'DOJ', 'Official Email ID', 'Aadhar No', 'Reports To', 'Remarks'], 'employees', { email: '', phone: 'Remarks' });
    expect(map).toEqual({ employeeCode: 'Emp Code', dateOfJoining: 'DOJ', aadhaarNumber: 'Aadhar No', reportingManager: 'Reports To', phone: 'Remarks' });
  });
  it('matches greytHR leave names and codes to JantaHR leave types', () => {
    expect(resolveLeaveType('PL', LEAVE_TYPES).type?.id).toBe('lt-pl');
    expect(resolveLeaveType('EL Balance', LEAVE_TYPES).type?.id).toBe('lt-pl');
    expect(resolveLeaveType('Earned Leave', LEAVE_TYPES).type?.id).toBe('lt-pl');
    expect(resolveLeaveType('CL', LEAVE_TYPES).type?.id).toBe('lt-cl');
    expect(resolveLeaveType('Sick Leave Closing Balance', LEAVE_TYPES).type?.id).toBe('lt-sl');
    expect(resolveLeaveType('LOP', LEAVE_TYPES).ignored).toBe(true);
    expect(resolveLeaveType('Birthday Leave', LEAVE_TYPES).type).toBeUndefined();
    expect(resolveLeaveType('Birthday Leave', LEAVE_TYPES, { 'Birthday Leave': 'lt-cl' }).type?.id).toBe('lt-cl');
  });
});

describe('dry-run plan on the sample greytHR export', () => {
  const files = () => [sheet('employees', 'greythr-employees.csv'), sheet('salary', 'greythr-salary.csv'), sheet('leave', 'greythr-leave-balances.csv')];

  it('reads the clean sample with no errors', () => {
    const plan = buildPlan(files(), ctx(), { salaryStructureId: 'st-1' });
    const errors = [...plan.global, ...plan.employees.flatMap((e) => e.issues)].filter((i) => i.level === 'error');
    expect(errors).toEqual([]);
    expect(plan.summary).toMatchObject({ rows: 10, create: 9, update: 0, skipLeft: 1, blocked: 0, managers: 8, salaries: 9, leaveBalances: 27 });
    expect(plan.departmentsToCreate).toEqual(['Finance', 'Management', 'Operations', 'Sales']); // Engineering exists
  });

  it('resolves every way the manager is written', () => {
    const plan = buildPlan(files(), ctx(), {});
    const mgr = (code: string) => plan.employees.find((e) => e.employeeCode === code)?.manager?.employeeCode;
    expect(mgr('NDT002')).toBe('NDT001'); // "Meera Raghavan (NDT001)"
    expect(mgr('NDT003')).toBe('NDT002'); // code
    expect(mgr('NDT004')).toBe('NDT002'); // name
    expect(mgr('NDT005')).toBe('NDT006'); // "NDT006 - Vikram Singh"
    expect(mgr('NDT008')).toBe('NDT001'); // name
  });

  it('normalises the row data, state for PT, salary and leave', () => {
    const plan = buildPlan(files(), ctx(), { salaryStructureId: 'st-1' });
    const priya = plan.employees.find((e) => e.employeeCode === 'NDT003')!;
    expect(priya.data).toMatchObject({ firstName: 'Priya', lastName: 'Nair', email: 'priya.nair@nilgiri-demo.test', gender: 'FEMALE', dateOfJoining: '2021-08-09', dateOfBirth: '1994-11-22', panNumber: 'CDEPN3456M', uanNumber: '100200300403', ifscCode: 'SBIN0004567', professionalTaxState: 'Karnataka', maritalStatus: 'SINGLE', ctc: 1200000 });
    expect(priya.salary).toEqual({ ctc: 1200000, fromDate: '2026-04-01', taxRegime: 'OLD' });
    expect(priya.leave).toEqual([{ leaveTypeId: 'lt-pl', leaveType: 'Privilege Leave', balance: 12.5 }, { leaveTypeId: 'lt-cl', leaveType: 'Casual Leave', balance: 3 }, { leaveTypeId: 'lt-sl', leaveType: 'Sick Leave', balance: 8 }]);
    expect(plan.leaveColumns.find((c) => c.source === 'LOP')).toMatchObject({ ignored: true });
    expect(plan.employees.find((e) => e.employeeCode === 'NDT008')!.data.dateOfJoining).toBe('2023-01-05');
    expect(plan.employees.find((e) => e.employeeCode === 'NDT010')!.data.professionalTaxState).toBe('Delhi');
    expect(plan.employees.find((e) => e.employeeCode === 'NDT009')).toMatchObject({ action: 'skip' });
  });

  it('salary never starts before the joining date', () => {
    const plan = buildPlan([sheet('employees', 'greythr-employees.csv')], ctx(), { salaryStructureId: 'st-1', salaryEffectiveFrom: '2023-01-01' });
    expect(plan.employees.find((e) => e.employeeCode === 'NDT007')!.salary).toBeUndefined(); // no CTC in the master file
    const withCtc = buildPlan([csv('employees', 'Employee No,Name,Email,DOJ,CTC\nE1,Asha Rao,asha@x.test,18-Apr-2023,600000\n')], ctx(), { salaryStructureId: 'st-1', salaryEffectiveFrom: '2023-01-01' });
    expect(withCtc.employees[0].salary).toMatchObject({ fromDate: '2023-04-18', ctc: 600000 });
  });

  it('re-running against people already in JantaHR turns creates into updates', () => {
    const existing = [{ id: 'e1', employeeCode: 'NDT001', email: 'meera.raghavan@nilgiri-demo.test', firstName: 'Meera', lastName: 'Raghavan', status: 'ACTIVE' },
      { id: 'e2', employeeCode: 'OLD-2', email: 'arjun.mehta@nilgiri-demo.test', firstName: 'Arjun', lastName: 'Mehta', status: 'ACTIVE' }];
    const plan = buildPlan(files(), ctx({ employees: existing }), {});
    expect(plan.employees.find((e) => e.employeeCode === 'NDT001')).toMatchObject({ action: 'update', existingId: 'e1' });
    expect(plan.employees.find((e) => e.employeeCode === 'NDT002')).toMatchObject({ action: 'update', existingId: 'e2' }); // matched by email
    expect(plan.employees.find((e) => e.employeeCode === 'NDT002')!.manager).toEqual({ employeeCode: 'NDT001', existingId: 'e1' });
    expect(plan.summary).toMatchObject({ create: 7, update: 2 });
  });
});

describe('dry-run problems, reported per row', () => {
  const HEAD = 'Employee No,Employee Name,DOJ,Email,Gender,PAN,IFSC,UAN,Bank Account Number,Reporting Manager,State\n';
  const plan = (body: string, over: Partial<PlanContext> = {}) => buildPlan([csv('employees', HEAD + body)], ctx(over), {});
  const issues = (p: ReturnType<typeof plan>, code: string) => p.employees.find((e) => e.employeeCode === code)!.issues.map((i) => `${i.level}:${i.field}:${i.message}`);

  it('flags bad PAN, IFSC, UAN, dates and Excel-rounded account numbers', () => {
    const p = plan('E1,Asha Rao,31-Feb-2021,asha@x.test,F,ABCDE12345,HDFC1234567,10020030040,5.01002E+13,,Karnataka\nE2,Ravi Iyer,03/25/2021,ravi@x.test,M,,,,,,Narnia\n');
    const a = issues(p, 'E1').join('\n');
    expect(a).toMatch(/error:dateOfJoining:.*not a real date/);
    expect(a).toMatch(/error:panNumber:/);
    expect(a).toMatch(/error:ifscCode:/);
    expect(a).toMatch(/error:uanNumber:.*12 digits/);
    expect(a).toMatch(/error:bankAccountNumber:.*Excel/);
    const r = issues(p, 'E2').join('\n');
    expect(r).toMatch(/month-first/);
    expect(r).toMatch(/error:state:.*Narnia/);
    expect(p.summary.blocked).toBe(2);
  });

  it('flags duplicate emails and codes, missing required fields and unknown managers', () => {
    const p = plan([
      'E1,Asha Rao,01-Jan-2024,same@x.test,F,,,,,,', 'E2,Ravi Iyer,01-Jan-2024,SAME@x.test,M,,,,,,', 'E3,Neha Joshi,,,,,,,,,',
      'E3,Kiran Pai,01-Jan-2024,kiran@x.test,M,,,,,Ghost Person,', 'E5,Dev Shah,01-Jan-2024,dev@x.test,M,,,,,E99,',
    ].join('\n'));
    expect(issues(p, 'E1').join()).toMatch(/Email same@x.test appears on rows 2, 3/);
    expect(issues(p, 'E2').join()).toMatch(/appears on rows 2, 3/);
    const neha = p.employees.find((e) => e.name === 'Neha Joshi')!.issues.map((i) => i.message).join('\n');
    expect(neha).toMatch(/Employee number E3 appears on rows 4, 5/);
    expect(neha).toMatch(/No email/);
    expect(neha).toMatch(/Date of joining is empty/);
    expect(p.employees.find((e) => e.name === 'Kiran Pai')!.issues.map((i) => i.message).join()).toMatch(/"Ghost Person" is not in the file or in JantaHR/);
    expect(issues(p, 'E5').join()).toMatch(/"E99" is not in the file/);
  });

  it('flags ambiguous manager names, reporting loops and blocks people under a blocked manager', () => {
    const p = plan([
      'E1,Amit Kumar,01-Jan-2024,amit1@x.test,M,,,,,,', 'E2,Amit Kumar,01-Jan-2024,amit2@x.test,M,,,,,,', 'E3,Sana Ali,01-Jan-2024,sana@x.test,F,,,,,Amit Kumar,',
      'E4,Loop One,01-Jan-2024,l1@x.test,M,,,,,E5,', 'E5,Loop Two,01-Jan-2024,l2@x.test,M,,,,,E4,',
      'E6,Bad Pan,01-Jan-2024,bp@x.test,M,NOTAPAN,,,,,', 'E7,Under Bad,01-Jan-2024,ub@x.test,F,,,,,E6,',
    ].join('\n'));
    expect(issues(p, 'E3').join()).toMatch(/matches 2 people/);
    expect(issues(p, 'E4').join()).toMatch(/loops back/);
    expect(issues(p, 'E7').join()).toMatch(/E6 \(row 7\) has errors/);
  });

  it('refuses an import with too few seats', () => {
    const p = plan('E1,Asha Rao,01-Jan-2024,asha@other.test,F,,,,,,\nE2,Ravi Iyer,01-Jan-2024,ravi@x.test,M,,,,,,\n', { seats: { limit: 10, used: 10 } });
    expect(p.global.map((g) => g.message).join()).toMatch(/adds 2 people, but the plan has 10 seats and 10 are in use/);
  });

  it('a code that matches one person and an email that matches another is an error, never an update', () => {
    const p = plan('E1,Asha Rao,01-Jan-2024,ravi@x.test,F,,,,,,\n', { employees: [
      { id: 'a', employeeCode: 'E1', email: 'asha@x.test', firstName: 'Asha', lastName: 'Rao', status: 'ACTIVE' },
      { id: 'b', employeeCode: 'E2', email: 'ravi@x.test', firstName: 'Ravi', lastName: 'Iyer', status: 'ACTIVE' },
    ] });
    expect(issues(p, 'E1').join()).toMatch(/belongs to E2/);
    expect(p.summary.update).toBe(0);
  });

  it('says which required columns it could not find', () => {
    const p = buildPlan([csv('employees', 'Code,Full Name,Phone\nE1,Asha Rao,9876500001\n')], ctx(), {});
    expect(p.global.map((g) => g.message).join('\n')).toMatch(/No "Work email \(sign-in\)" column/);
    expect(p.global.map((g) => g.message).join('\n')).toMatch(/No "Date of joining" column/);
  });

  it('reads leave balances written one row per leave type, and refuses unknown leave types', () => {
    const emp = csv('employees', 'Employee No,Name,Email,DOJ\nE1,Asha Rao,asha@x.test,01-Jan-2024\n');
    const long = csv('leave', 'Employee No,Leave Type,Opening Balance,Closing Balance\nE1,Privilege Leave,10,8.5\nE1,Casual Leave,12,7\nE1,Birthday Leave,1,1\n');
    const p = buildPlan([emp, long], ctx(), {});
    expect(p.employees[0].leave).toEqual([{ leaveTypeId: 'lt-pl', leaveType: 'Privilege Leave', balance: 8.5 }, { leaveTypeId: 'lt-cl', leaveType: 'Casual Leave', balance: 7 }]);
    expect(p.global.map((g) => g.message).join()).toMatch(/"Birthday Leave" matches no JantaHR leave type/);
    const fixed = buildPlan([emp, long], ctx(), { leaveTypeMap: { 'Birthday Leave': '' } });
    expect(fixed.global.filter((g) => g.level === 'error')).toEqual([]);
  });

  it('reads monthly CTC and warns when a plain CTC looks monthly', () => {
    const p = buildPlan([csv('employees', 'Employee No,Name,Email,DOJ,CTC\nE1,Asha Rao,asha@x.test,01-Jan-2024,45000\n')], ctx(), {});
    expect(p.employees[0].issues.map((i) => i.message).join()).toMatch(/under ₹60,000 a year/);
    const monthly = buildPlan([csv('employees', 'Employee No,Name,Email,DOJ,CTC\nE1,Asha Rao,asha@x.test,01-Jan-2024,45000\n')], ctx(), { ctcPeriod: 'monthly' });
    expect(monthly.employees[0].data.ctc).toBe(540000);
  });
});

// ---- review findings (2026-12-03): crafted files, slow cells, the wrong person's record ----
const workbook = (sheetXml: string, extra: Record<string, string> = {}) => zip({
  'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': sheetXml,
  ...extra,
});

describe('crafted spreadsheets are refused before they cost memory (finding 1)', () => {
  it('a row numbered 300,000,000 is refused at once, not padded', () => {
    const file = workbook('<worksheet><sheetData><row r="300000000"><c r="A300000000" t="inlineStr"><is><t>x</t></is></c></row></sheetData></worksheet>');
    expect(file.length).toBeLessThan(1000);
    const t = Date.now();
    expect(() => readSpreadsheet('bomb.xlsx', file)).toThrow(/more than 5000 rows/);
    expect(Date.now() - t).toBeLessThan(200);
  });
  it('a cell in column ZZZZZZZ is refused at once, not padded', () => {
    const t = Date.now();
    expect(() => readSpreadsheet('wide.xlsx', workbook('<worksheet><sheetData><row r="1"><c r="ZZZZZZZ1"><v>1</v></c></row></sheetData></worksheet>'))).toThrow(new RegExp(`more than ${MAX_SHEET_COLUMNS} columns`));
    expect(Date.now() - t).toBeLessThan(200);
  });
  it('a part that unpacks past the 20 MB budget is refused', () => {
    const huge = `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>${'0'.repeat(25 * 1024 * 1024)}</t></is></c></row></sheetData></worksheet>`;
    expect(() => readSpreadsheet('zipbomb.xlsx', workbook(huge))).toThrow(/more than 20 MB/);
  });
  it('sheets other than the first are never unpacked', () => {
    const bomb = `<worksheet>${'0'.repeat(25 * 1024 * 1024)}</worksheet>`;
    const rows = readSpreadsheet('two.xlsx', workbook('<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Employee No</t></is></c></row></sheetData></worksheet>', { 'xl/worksheets/sheet2.xml': bomb }));
    expect(rows).toEqual([['Employee No']]);
  });
  it('CSV rows wider than the column cap are refused', () => {
    expect(() => readSpreadsheet('wide.csv', Buffer.from(`${'a,'.repeat(MAX_SHEET_COLUMNS + 5)}\n`))).toThrow(/columns/);
  });
});

describe('a long crafted cell does not stall the server (finding 2)', () => {
  it('the email check is linear', () => {
    const evil = `a@${'.'.repeat(200000)}@`;
    let t = Date.now();
    expect(isEmail(evil)).toBe(false);
    expect(Date.now() - t).toBeLessThan(50);
    t = Date.now();
    const p = buildPlan([csv('employees', `Employee No,Name,Email,DOJ,Remarks\nE1,Asha Rao,${evil},01-Jan-2024,${evil}\n`)], ctx(), {});
    expect(Date.now() - t).toBeLessThan(500);
    expect(p.employees[0].issues.map((i) => i.message).join()).toMatch(/is not an email address/);
    expect(isEmail('asha.rao@nilgiri-demo.test')).toBe(true);
    expect(isEmail('a@b@c.test')).toBe(false);
    expect(isEmail('asha@localhost')).toBe(false);
  });
});

describe('an employee number never lands on a different person (finding 3)', () => {
  const owner = { id: 'own', employeeCode: 'EMP001', email: 'owner@nilgiri-demo.test', firstName: 'Owner', lastName: 'Admin', status: 'ACTIVE' };
  const HEAD = 'Employee No,Employee Name,DOJ,Email,Gender,PAN\n';
  it('a file whose EMP001 is someone else is an error, not an update of the owner', () => {
    const p = buildPlan([csv('employees', `${HEAD}EMP001,Meera Raghavan,01-Apr-2019,meera@nilgiri-demo.test,F,ABCPR1234K\n`)], ctx({ employees: [owner], selfEmployeeId: 'own' }), {});
    const e = p.employees[0];
    expect(e.blocked).toBe(true);
    expect(e.issues.map((i) => i.message).join()).toMatch(/EMP001 is Owner Admin \(owner@nilgiri-demo.test\) in JantaHR, not meera@nilgiri-demo.test/);
    expect(p.summary.update).toBe(0);
  });
  it("the signed-in admin's own row is matched but marked to be left alone", () => {
    const p = buildPlan([csv('employees', `${HEAD}EMP001,Owner Admin,01-Apr-2019,owner@nilgiri-demo.test,M,ABCPR1234K\nE2,Asha Rao,01-Jan-2024,asha@nilgiri-demo.test,F,\n`)], ctx({ employees: [owner], selfEmployeeId: 'own' }), {});
    expect(p.employees[0]).toMatchObject({ action: 'update', existingId: 'own', self: true, blocked: false });
    expect(p.employees[0].issues.map((i) => i.message).join()).toMatch(/your own record/);
  });
  it('two rows that land on one JantaHR person are both errors', () => {
    const asha = { id: 'a', employeeCode: 'E1', email: 'asha@x.test', firstName: 'Asha', lastName: 'Rao', status: 'ACTIVE' };
    const p = buildPlan([csv('employees', `${HEAD}E1,Asha Rao,01-Jan-2024,asha@x.test,F,\nE9,Asha R,01-Jan-2024,asha@x.test,F,\n`)], ctx({ employees: [asha] }), {});
    // same email is already a duplicate; also make the number+email pair land twice
    const q = buildPlan([csv('employees', `${HEAD}E1,Asha Rao,01-Jan-2024,asha@x.test,F,\nOLD-1,Asha Rao,01-Jan-2024,ASHA@x.test ,F,\n`)], ctx({ employees: [asha] }), {});
    expect(p.summary.blocked).toBe(2);
    expect(q.employees.every((e) => e.blocked)).toBe(true);
    expect(q.employees[1].issues.map((i) => i.message).join()).toMatch(/JantaHR record of E1 appears on rows 2, 3/);
  });
});

describe('other review fixes', () => {
  it('a manager who has left JantaHR is never resolved', () => {
    const left = { id: 'l', employeeCode: 'E7', email: 'gone@x.test', firstName: 'Ravi', lastName: 'Iyer', status: 'LEFT' };
    const p = buildPlan([csv('employees', 'Employee No,Name,Email,DOJ,Reporting Manager\nE1,Asha Rao,asha@x.test,01-Jan-2024,Ravi Iyer\nE2,Dev Shah,dev@x.test,01-Jan-2024,E7\n')], ctx({ employees: [left] }), {});
    expect(p.employees.every((e) => e.issues.some((i) => /is not in the file or in JantaHR/.test(i.message)))).toBe(true);
  });
  it('department and designation names longer than the database allows are row errors', () => {
    const p = buildPlan([csv('employees', `Employee No,Name,Email,DOJ,Department\nE1,Asha Rao,asha@x.test,01-Jan-2024,${'D'.repeat(300)}\n`)], ctx(), {});
    expect(p.employees[0].issues.map((i) => i.message).join()).toMatch(/Department name is longer than 255/);
  });
});
