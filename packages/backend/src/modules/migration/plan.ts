import { Gender, MaritalStatus, TaxRegime } from '@prisma/client';
import { ColumnMap, FIELDS, FileKind, findHeaderRow, mapColumns, normaliseHeader } from './columns';
import {
  fromExponent, hasLeft, nameKey, parseAadhaar, parseBankAccount, parseDate, parseDays, parseEmail, parseEsi, parseGender, parseIfsc, parseManagerRef, parseMarital,
  parseMoney, parsePan, parsePhone, parseRegime, parseState, parseUan, Parsed, scientific, splitName, stateFromLocation,
} from './normalise';

/**
 * The dry-run: turns greytHR spreadsheets into a per-row plan with every problem found, without touching the database.
 * The import executes exactly this plan, so what the preview shows is what gets written. Pure, for unit tests.
 */

export interface Issue { level: 'error' | 'warning'; field?: string; message: string }

export interface SheetInput { kind: FileKind; fileName: string; rows: string[][]; mapping?: Record<string, string | null> }

export interface ExistingEmployee { id: string; employeeCode: string; email: string; firstName: string; middleName?: string | null; lastName: string; status: string }
export interface LeaveTypeRef { id: string; name: string; isLWP: boolean; isEarnedLeave: boolean; isCompensatory?: boolean }

export interface PlanContext {
  today: string; // YYYY-MM-DD in India
  employees: ExistingEmployee[]; // this company's employees
  /** The signed-in admin's own employee record: the import never changes it. */
  selfEmployeeId?: string;
  departments: string[];
  designations: string[];
  leaveTypes: LeaveTypeRef[];
  structures: { id: string; name: string; isActive: boolean }[];
  seats: { limit: number | null; used: number };
}

export interface PlanOptions {
  salaryStructureId?: string;
  salaryEffectiveFrom?: string; // YYYY-MM-DD; overrides the file
  ctcPeriod?: 'annual' | 'monthly'; // how to read a plain "CTC" column
  leaveTypeMap?: Record<string, string>; // greytHR leave name or column -> JantaHR leave type id ('' = ignore)
}

export interface EmployeeData {
  employeeCode: string; firstName: string; middleName?: string; lastName: string; email: string; personalEmail?: string; phone?: string;
  gender: Gender; dateOfBirth?: string; dateOfJoining: string; dateOfConfirmation?: string; maritalStatus?: MaritalStatus; bloodGroup?: string;
  fatherName?: string; spouseName?: string; nationality?: string; currentAddress?: string; permanentAddress?: string; city?: string; state?: string;
  pincode?: string; professionalTaxState?: string; employmentType?: string; workLocation?: string; panNumber?: string; aadhaarNumber?: string;
  uanNumber?: string; pfAccountNumber?: string; esicNumber?: string; bankName?: string; bankAccountNumber?: string; ifscCode?: string; bankBranch?: string;
  ctc?: number;
}

export interface PlannedLeave { leaveTypeId: string; leaveType: string; balance: number }
export interface PlannedEmployee {
  row: number; // the row number the person sees in the spreadsheet
  employeeCode: string;
  email: string;
  name: string;
  action: 'create' | 'update' | 'skip';
  existingId?: string;
  data: Partial<EmployeeData>;
  department?: string;
  designation?: string;
  managerRaw?: string;
  manager?: { employeeCode: string; existingId?: string };
  salary?: { ctc: number; fromDate: string; taxRegime?: TaxRegime };
  leave: PlannedLeave[];
  issues: Issue[];
  blocked: boolean; // has an error: not imported
  /** The signed-in admin's own record: managers can point at it, but the import does not change it. */
  self?: boolean;
}

export interface FileSummary { kind: FileKind; fileName: string; headerRow: number; headers: string[]; mapping: ColumnMap; unmapped: string[]; dataRows: number }
export interface LeaveColumn { source: string; leaveTypeId?: string; leaveType?: string; ignored?: boolean }

export interface Plan {
  files: FileSummary[];
  fields: Record<FileKind, { field: string; label: string; required: boolean }[]>;
  employees: PlannedEmployee[];
  departmentsToCreate: string[];
  designationsToCreate: string[];
  leaveColumns: LeaveColumn[];
  global: Issue[];
  summary: { rows: number; create: number; update: number; skipLeft: number; blocked: number; managers: number; salaries: number; leaveBalances: number; errors: number; warnings: number };
}

const lc = (s: string) => s.trim().toLowerCase();
/** Employee numbers as typed, or as a number cell gives them ("1001.0", "1.001E3" when exact). */
const cleanCode = (s: string) => (scientific(s) ? fromExponent(s).value ?? s : s).trim().replace(/\.0+$/, '');
const labelled = <T>(label: string, p: Parsed<T>): Parsed<T> => (p.error ? { error: `${label}: ${p.error}` } : p);
const err = (field: string | undefined, message: string): Issue => ({ level: 'error', field, message });
const warn = (field: string | undefined, message: string): Issue => ({ level: 'warning', field, message });

function readSheet(input: SheetInput) {
  const headerRow = findHeaderRow(input.rows, input.kind);
  const headers = (input.rows[headerRow] ?? []).map((h) => h.trim());
  const mapping = mapColumns(headers, input.kind, input.mapping);
  const used = new Set(Object.values(mapping));
  const body = input.rows.slice(headerRow + 1).map((cells, i) => ({ row: headerRow + i + 2, cells })).filter((r) => r.cells.some((c) => c.trim() !== ''));
  const get = (cells: string[], field: string) => {
    const h = mapping[field];
    if (!h) return '';
    return (cells[headers.indexOf(h)] ?? '').trim();
  };
  const summary: FileSummary = { kind: input.kind, fileName: input.fileName, headerRow: headerRow + 1, headers, mapping, unmapped: headers.filter((h) => h && !used.has(h)), dataRows: body.length };
  return { headerRow, headers, mapping, body, get, summary };
}

/** Initials of a leave type name: "Privilege Leave" -> "pl". */
const initials = (s: string) => nameKey(s).split(' ').map((w) => w[0]).join('');
const LEAVE_WORDS = /\b(balance|bal|closing|available|avail|current|days|leave|leaves|as on.*)\b/g;

export function resolveLeaveType(label: string, types: LeaveTypeRef[], overrides: Record<string, string> = {}): { type?: LeaveTypeRef; ignored?: boolean } {
  if (label in overrides) {
    const id = overrides[label];
    if (!id) return { ignored: true };
    const t = types.find((x) => x.id === id);
    return t ? { type: t } : {};
  }
  const k = nameKey(label);
  const usable = types.filter((t) => !t.isCompensatory);
  const byName = usable.find((t) => nameKey(t.name) === k);
  if (byName) return { type: byName };
  const bare = k.replace(LEAVE_WORDS, ' ').replace(/\s+/g, ' ').trim();
  if (!bare) return {};
  if (['lop', 'lwp', 'loss of pay', 'leave without pay', 'without pay'].includes(bare) || ['lop', 'lwp'].includes(k)) return { ignored: true };
  const byBareName = usable.find((t) => nameKey(t.name).replace(LEAVE_WORDS, ' ').replace(/\s+/g, ' ').trim() === bare);
  if (byBareName) return { type: byBareName };
  const code = bare.replace(/\s/g, '');
  const byInitials = usable.filter((t) => initials(t.name) === code || initials(t.name).replace(/l$/, '') === code);
  if (byInitials.length === 1) return { type: byInitials[0] };
  // earned / privilege / annual leave are one thing under different names
  if (['el', 'pl', 'al', 'earned', 'privilege', 'annual'].includes(code)) {
    const earned = usable.filter((t) => t.isEarnedLeave);
    if (earned.length === 1) return { type: earned[0] };
  }
  return {};
}

export function buildPlan(sheets: SheetInput[], ctx: PlanContext, options: PlanOptions = {}): Plan {
  const global: Issue[] = [];
  const files: FileSummary[] = [];
  const fields = Object.fromEntries((Object.keys(FIELDS) as FileKind[]).map((k) => [k, FIELDS[k].map((f) => ({ field: f.field, label: f.label, required: !!f.required }))])) as Plan['fields'];
  const empty: Plan = { files, fields, employees: [], departmentsToCreate: [], designationsToCreate: [], leaveColumns: [], global, summary: { rows: 0, create: 0, update: 0, skipLeft: 0, blocked: 0, managers: 0, salaries: 0, leaveBalances: 0, errors: 0, warnings: 0 } };

  const master = sheets.find((s) => s.kind === 'employees');
  if (!master) {
    global.push(err(undefined, 'Upload the employee master file first.'));
    return finish(empty);
  }
  const m = readSheet(master);
  files.push(m.summary);
  if (!m.mapping.fullName && !m.mapping.firstName) global.push(err('fullName', 'No name column found in the employee file. Pick the column for "Full name" or "First name".'));
  for (const f of FIELDS.employees.filter((x) => x.required)) if (!m.mapping[f.field]) global.push(err(f.field, `No "${f.label}" column found in the employee file. Pick it in the column mapping.`));
  if (!m.body.length) global.push(err(undefined, 'The employee file has no data rows under its header.'));
  if (global.some((g) => g.level === 'error')) return finish({ ...empty, files });

  const byCode = new Map(ctx.employees.map((e) => [lc(e.employeeCode), e]));
  const byEmail = new Map(ctx.employees.map((e) => [lc(e.email), e]));

  // ---- pass 1: each employee row on its own ----------------------------------
  const employees: PlannedEmployee[] = m.body.map(({ row, cells }) => {
    const v = (f: string) => m.get(cells, f);
    const issues: Issue[] = [];
    const data: Partial<EmployeeData> = {};
    const take = <T>(field: keyof EmployeeData, p: Parsed<T>, level: 'error' | 'warning' = 'error') => {
      if (p.error) issues.push(level === 'error' ? err(field, p.error) : warn(field, `${p.error}; left blank`));
      else if (p.value !== undefined && p.value !== '') (data as Record<string, unknown>)[field] = p.value;
    };

    let code = v('employeeCode');
    if (!code) issues.push(err('employeeCode', 'Employee number is empty'));
    else if (scientific(code)) {
      const x = fromExponent(code);
      if (x.value) code = x.value;
      else issues.push(err('employeeCode', `Employee number "${code}" was turned into a rounded number by Excel`));
    }
    data.employeeCode = code.replace(/\.0+$/, '');

    // names
    if (m.mapping.firstName && v('firstName')) {
      data.firstName = v('firstName');
      if (v('middleName')) data.middleName = v('middleName');
      data.lastName = v('lastName');
    } else if (v('fullName')) Object.assign(data, splitName(v('fullName')));
    if (!data.firstName) issues.push(err('fullName', 'Name is empty'));
    if ((data.firstName?.length ?? 0) > 100 || (data.lastName?.length ?? 0) > 100) issues.push(err('fullName', 'Name is longer than 100 characters'));

    // sign-in email
    take('personalEmail', parseEmail(v('personalEmail')), 'warning');
    const email = parseEmail(v('email'));
    if (email.error) issues.push(err('email', email.error));
    else if (email.value) data.email = email.value;
    else if (data.personalEmail) {
      data.email = data.personalEmail;
      issues.push(warn('email', 'No work email: the personal email becomes the sign-in email'));
    } else issues.push(err('email', 'No email: JantaHR needs one per person to create their sign-in'));

    // dates
    take('dateOfJoining', labelled('Date of joining', parseDate(v('dateOfJoining'))));
    if (!data.dateOfJoining && !issues.some((i) => i.field === 'dateOfJoining')) issues.push(err('dateOfJoining', 'Date of joining is empty'));
    take('dateOfBirth', labelled('Date of birth', parseDate(v('dateOfBirth'))));
    take('dateOfConfirmation', labelled('Confirmation date', parseDate(v('dateOfConfirmation'))), 'warning');
    if (data.dateOfBirth && data.dateOfJoining && data.dateOfBirth >= data.dateOfJoining) issues.push(err('dateOfBirth', `Date of birth ${data.dateOfBirth} is not before the joining date ${data.dateOfJoining}`));
    if (data.dateOfBirth && data.dateOfBirth > `${Number(ctx.today.slice(0, 4)) - 14}${ctx.today.slice(4)}`) issues.push(err('dateOfBirth', `Date of birth ${data.dateOfBirth} makes this person younger than 14`));
    if (data.dateOfJoining && data.dateOfJoining > ctx.today) issues.push(warn('dateOfJoining', `Joins in the future (${data.dateOfJoining})`));

    // personal
    const g = parseGender(v('gender'));
    if (g.error) issues.push(err('gender', g.error));
    if (g.value) data.gender = g.value;
    else if (!g.error) issues.push(warn('gender', 'Gender is empty: new people get Other (it decides maternity and paternity leave)'));
    take('maritalStatus', parseMarital(v('maritalStatus')), 'warning');
    take('phone', parsePhone(v('phone')), 'warning');
    for (const f of ['bloodGroup', 'fatherName', 'spouseName', 'nationality', 'currentAddress', 'permanentAddress', 'city', 'pincode', 'employmentType'] as const) if (v(f)) data[f] = v(f);
    if (v('location')) data.workLocation = v('location');

    // state decides professional tax
    if (v('state')) {
      const st = parseState(v('state'));
      if (st.error) issues.push(err('state', st.error));
      else data.state = data.professionalTaxState = st.value;
    } else if (v('location') && stateFromLocation(v('location'))) {
      data.professionalTaxState = stateFromLocation(v('location'));
      issues.push(warn('state', `PT state ${data.professionalTaxState} taken from location "${v('location')}"`));
    } else issues.push(warn('state', 'No state: professional tax uses the company state'));

    // statutory and bank
    take('panNumber', parsePan(v('panNumber')));
    take('aadhaarNumber', parseAadhaar(v('aadhaarNumber')));
    take('uanNumber', parseUan(v('uanNumber')));
    take('esicNumber', parseEsi(v('esicNumber')));
    if (v('pfAccountNumber')) data.pfAccountNumber = v('pfAccountNumber').toUpperCase();
    take('bankAccountNumber', parseBankAccount(v('bankAccountNumber')));
    take('ifscCode', parseIfsc(v('ifscCode')));
    if (v('bankName')) data.bankName = v('bankName');
    if (v('bankBranch')) data.bankBranch = v('bankBranch');
    if (data.bankAccountNumber && !data.ifscCode) issues.push(warn('ifscCode', 'Bank account without an IFSC: salary transfers need both'));
    if (data.ifscCode && !data.bankAccountNumber) issues.push(warn('bankAccountNumber', 'IFSC without a bank account number'));

    // CTC in the master file (a salary file overrides it)
    const annual = parseMoney(v('ctc'));
    const monthly = parseMoney(v('ctcMonthly'));
    if (annual.error) issues.push(err('ctc', annual.error));
    if (monthly.error) issues.push(err('ctcMonthly', monthly.error));
    const ctc = monthly.value ? monthly.value * 12 : annual.value ? (options.ctcPeriod === 'monthly' ? annual.value * 12 : annual.value) : undefined;
    if (ctc) data.ctc = ctc;

    const left = hasLeft(v('status'), parseDate(v('dateOfLeaving')).value, ctx.today);
    const name = [data.firstName, data.middleName, data.lastName].filter(Boolean).join(' ');
    const planned: PlannedEmployee = {
      row, employeeCode: data.employeeCode ?? '', email: data.email ?? '', name, action: left ? 'skip' : 'create', data,
      department: v('department') || undefined, designation: v('designation') || undefined, managerRaw: v('reportingManager') || undefined,
      leave: [], issues, blocked: false,
    };
    if (left) issues.splice(0, issues.length, warn('status', `Has left (${[v('status'), v('dateOfLeaving')].filter(Boolean).join(', ')}): not imported`));

    // match an existing employee in this company: employee number first, then email
    const hitCode = code ? byCode.get(lc(planned.employeeCode)) : undefined;
    const hitEmail = planned.email ? byEmail.get(planned.email) : undefined;
    if (hitCode && hitEmail && hitCode.id !== hitEmail.id) {
      issues.push(err('email', `Employee number ${planned.employeeCode} is ${hitCode.firstName} ${hitCode.lastName} in JantaHR, but ${planned.email} belongs to ${hitEmail.employeeCode}`));
    } else if (hitCode || hitEmail) {
      const hit = (hitCode ?? hitEmail)!;
      if (!left) planned.action = 'update';
      planned.existingId = hit.id;
      // the employee number is someone else's in JantaHR: never update a different person's record (every new
      // workspace's owner is EMP001, which a greytHR file can easily use for another person)
      if (hitCode && planned.email && lc(hit.email) !== planned.email) {
        issues.push(err('employeeCode', `Employee number ${hit.employeeCode} is ${[hit.firstName, hit.lastName].filter(Boolean).join(' ')} (${hit.email}) in JantaHR, not ${planned.email}. Change the employee number in the file, or that person's number in JantaHR, so each number is one person.`));
      }
      if (hit.id === ctx.selfEmployeeId) {
        planned.self = true;
        issues.push(warn(undefined, 'This is your own record: the import does not change it (managers can still report to you). Check your details on your profile.'));
      }
      if (!hitCode && hitEmail && lc(hit.employeeCode) !== lc(planned.employeeCode)) {
        issues.push(warn('employeeCode', `Matched by email to ${hit.employeeCode}; JantaHR keeps employee number ${hit.employeeCode}`));
      }
    }
    if ((planned.department?.length ?? 0) > 255) issues.push(err('department', 'Department name is longer than 255 characters'));
    if ((planned.designation?.length ?? 0) > 255) issues.push(err('designation', 'Designation is longer than 255 characters'));
    return planned;
  });

  // duplicates inside the file
  const dupes = (key: (e: PlannedEmployee) => string, field: string, label: string, shown: (e: PlannedEmployee) => string) => {
    const seen = new Map<string, PlannedEmployee[]>();
    for (const e of employees) {
      const k = key(e);
      if (k) seen.set(k, [...(seen.get(k) ?? []), e]);
    }
    for (const list of seen.values()) if (list.length > 1) for (const e of list) e.issues.push(err(field, `${label} ${shown(list[0])} appears on rows ${list.map((x) => x.row).join(', ')}`));
  };
  dupes((e) => lc(e.employeeCode), 'employeeCode', 'Employee number', (e) => e.employeeCode);
  dupes((e) => e.email, 'email', 'Email', (e) => e.email);
  // two rows that land on the same JantaHR person (one by number, one by email) would overwrite each other
  dupes((e) => e.existingId ?? '', 'employeeCode', 'JantaHR record of', (e) => `${ctx.employees.find((x) => x.id === e.existingId)?.employeeCode ?? ''}`);

  const live = () => employees.filter((e) => e.action !== 'skip');
  const fileByCode = new Map(employees.filter((e) => e.employeeCode).map((e) => [lc(e.employeeCode), e]));

  // ---- salary file -----------------------------------------------------------
  const salarySheet = sheets.find((s) => s.kind === 'salary');
  const salaryRows = new Map<string, { row: number; ctc?: number; effectiveFrom?: string; taxRegime?: TaxRegime; issues: Issue[] }>();
  if (salarySheet) {
    const s = readSheet(salarySheet);
    files.push(s.summary);
    if (!s.mapping.employeeCode) global.push(err('employeeCode', `${salarySheet.fileName}: no "Employee number" column found`));
    else if (!s.mapping.ctc && !s.mapping.ctcMonthly) global.push(err('ctc', `${salarySheet.fileName}: no CTC column found. Pick "Annual CTC" or "Monthly CTC" in the column mapping.`));
    else {
      for (const { row, cells } of s.body) {
        const code = lc(cleanCode(s.get(cells, 'employeeCode')));
        if (!code) continue;
        const issues: Issue[] = [];
        const a = parseMoney(s.get(cells, 'ctc'));
        const mo = parseMoney(s.get(cells, 'ctcMonthly'));
        const eff = parseDate(s.get(cells, 'effectiveFrom'));
        const reg = parseRegime(s.get(cells, 'taxRegime'));
        for (const p of [a, mo, eff, reg]) if (p.error) issues.push(err('salary', `${salarySheet.fileName} row ${row}: ${p.error}`));
        const ctc = mo.value ? mo.value * 12 : a.value ? (options.ctcPeriod === 'monthly' ? a.value * 12 : a.value) : undefined;
        if (salaryRows.has(code)) {
          const prev = salaryRows.get(code)!;
          // a salary history export: keep the latest revision
          if ((eff.value ?? '') < (prev.effectiveFrom ?? '')) continue;
          issues.push(warn('salary', `${salarySheet.fileName}: several rows for this person; using row ${row}${eff.value ? ` (from ${eff.value})` : ''}`));
        }
        salaryRows.set(code, { row, ctc, effectiveFrom: eff.value, taxRegime: reg.value, issues });
        if (!fileByCode.has(code) && !byCode.has(code)) global.push(warn(undefined, `${salarySheet.fileName} row ${row}: employee ${code.toUpperCase()} is not in the employee file or JantaHR`));
      }
    }
  }

  // ---- leave file ------------------------------------------------------------
  const leaveColumns: LeaveColumn[] = [];
  const leaveSheet = sheets.find((s) => s.kind === 'leave');
  const balances = new Map<string, { leave: PlannedLeave[]; issues: Issue[] }>();
  if (leaveSheet) {
    const s = readSheet(leaveSheet);
    files.push(s.summary);
    const overrides = options.leaveTypeMap ?? {};
    const addBalance = (code: string, label: string, raw: string, row: number) => {
      const entry = balances.get(code) ?? { leave: [], issues: [] };
      balances.set(code, entry);
      const col = leaveColumns.find((c) => c.source === label);
      if (!col || col.ignored) return;
      const days = parseDays(raw);
      if (days.error) { entry.issues.push(err('leave', `${leaveSheet.fileName} row ${row}, ${label}: ${days.error}`)); return; }
      if (days.value === undefined) return;
      if (!col.leaveTypeId) { entry.issues.push(err('leave', `${leaveSheet.fileName} row ${row}: "${label}" matches no JantaHR leave type; map it in the leave step`)); return; }
      if (entry.leave.some((l) => l.leaveTypeId === col.leaveTypeId)) { entry.issues.push(err('leave', `${leaveSheet.fileName}: two balances for ${col.leaveType} (row ${row})`)); return; }
      entry.leave.push({ leaveTypeId: col.leaveTypeId, leaveType: col.leaveType!, balance: days.value });
    };
    const register = (label: string) => {
      if (leaveColumns.some((c) => c.source === label)) return;
      const r = resolveLeaveType(label, ctx.leaveTypes, overrides);
      leaveColumns.push({ source: label, leaveTypeId: r.type?.id, leaveType: r.type?.name, ignored: r.ignored || r.type?.isLWP });
    };
    if (!s.mapping.employeeCode) global.push(err('employeeCode', `${leaveSheet.fileName}: no "Employee number" column found`));
    else if (s.mapping.leaveType) {
      // one row per person per leave type
      if (!s.mapping.balance) global.push(err('balance', `${leaveSheet.fileName}: no balance column found. Pick "Closing balance" in the column mapping.`));
      else for (const { row, cells } of s.body) {
        const code = lc(cleanCode(s.get(cells, 'employeeCode')));
        const label = s.get(cells, 'leaveType');
        if (!code || !label) continue;
        register(label);
        addBalance(code, label, s.get(cells, 'balance'), row);
      }
    } else {
      // one column per leave type ("PL", "CL Balance", "Sick Leave")
      const used = new Set(Object.values(s.mapping));
      const candidates = s.headers.filter((h) => h && !used.has(h) && !/name|department|designation|location|date|join|status|email/i.test(h));
      for (const h of candidates) {
        const r = resolveLeaveType(h, ctx.leaveTypes, overrides);
        if (r.type || r.ignored || /leave|balance|bal\b|\b[a-z]l\b/i.test(h) || h in overrides) register(h);
      }
      if (!leaveColumns.length) global.push(err(undefined, `${leaveSheet.fileName}: no leave balance columns found. Use one row per leave type ("Leave Type" + "Closing Balance") or one column per leave type.`));
      for (const { row, cells } of s.body) {
        const code = lc(cleanCode(s.get(cells, 'employeeCode')));
        if (!code) continue;
        for (const c of leaveColumns) addBalance(code, c.source, (cells[s.headers.indexOf(c.source)] ?? '').trim(), row);
      }
    }
    for (const c of leaveColumns) if (!c.leaveTypeId && !c.ignored) global.push(err('leave', `Leave type "${c.source}" matches no JantaHR leave type. Map it, or ignore it, in the leave step.`));
    for (const code of balances.keys()) if (!fileByCode.has(code) && !byCode.has(code)) global.push(warn(undefined, `${leaveSheet.fileName}: employee ${code.toUpperCase()} is not in the employee file or JantaHR`));
  }

  // ---- salary + leave onto each person ----------------------------------------
  const structure = options.salaryStructureId ? ctx.structures.find((s) => s.id === options.salaryStructureId) : undefined;
  if (options.salaryStructureId && (!structure || !structure.isActive)) global.push(err('salary', 'The chosen salary structure was not found or is inactive.'));
  const defaultFrom = options.salaryEffectiveFrom ?? `${ctx.today.slice(0, 7)}-01`;
  let anySalary = false;
  for (const e of employees) {
    const code = lc(e.employeeCode);
    const sal = salaryRows.get(code);
    if (sal) {
      e.issues.push(...sal.issues);
      if (sal.ctc) e.data.ctc = sal.ctc;
    }
    if (e.data.ctc !== undefined && e.data.ctc > 0 && e.data.ctc < 60000) e.issues.push(warn('ctc', `CTC ${e.data.ctc} is under ₹60,000 a year: if the file has monthly figures, choose "monthly" for the CTC column`));
    if (e.data.ctc && e.action !== 'skip') {
      anySalary = true;
      if (structure) {
        let fromDate = options.salaryEffectiveFrom ?? sal?.effectiveFrom ?? defaultFrom;
        if (e.data.dateOfJoining && fromDate < e.data.dateOfJoining) {
          if (sal?.effectiveFrom || options.salaryEffectiveFrom) e.issues.push(warn('salary', `Salary starts on the joining date ${e.data.dateOfJoining}, not ${fromDate}`));
          fromDate = e.data.dateOfJoining;
        }
        e.salary = { ctc: e.data.ctc, fromDate, taxRegime: sal?.taxRegime };
      }
    }
    const bal = balances.get(code);
    if (bal) {
      e.issues.push(...bal.issues);
      e.leave = bal.leave;
    }
  }
  if (anySalary && !structure && !options.salaryStructureId) global.push(warn('salary', 'Choose a salary structure to assign one with each CTC. Without it the CTC is saved on the profile only.'));

  // ---- pass 2: reporting managers -------------------------------------------
  const fileByName = new Map<string, PlannedEmployee[]>();
  for (const e of employees) fileByName.set(nameKey(e.name), [...(fileByName.get(nameKey(e.name)) ?? []), e]);
  // people who have left JantaHR are never made anyone's manager
  const current = ctx.employees.filter((x) => x.status !== 'LEFT');
  const currentByCode = new Map(current.map((x) => [lc(x.employeeCode), x]));
  const dbByName = new Map<string, ExistingEmployee[]>();
  for (const x of current) {
    const n = nameKey([x.firstName, x.middleName, x.lastName].filter(Boolean).join(' '));
    const short = nameKey(`${x.firstName} ${x.lastName}`);
    for (const k of new Set([n, short])) dbByName.set(k, [...(dbByName.get(k) ?? []), x]);
  }
  const target = new Map<PlannedEmployee, PlannedEmployee | ExistingEmployee>();
  for (const e of employees) {
    if (!e.managerRaw || e.action === 'skip') continue;
    const ref = parseManagerRef(e.managerRaw);
    let found: PlannedEmployee | ExistingEmployee | undefined;
    for (const c of ref.codes) {
      const k = lc(c);
      found = fileByCode.get(k) ?? currentByCode.get(k);
      if (found) break;
    }
    if (!found && ref.name) {
      const k = nameKey(ref.name);
      const inFile = fileByName.get(k) ?? [];
      const inDb = (dbByName.get(k) ?? []).filter((x) => !inFile.some((f) => f.existingId === x.id));
      const all = [...inFile, ...inDb];
      if (all.length > 1) { e.issues.push(err('reportingManager', `Reporting manager "${e.managerRaw}" matches ${all.length} people; write the manager's employee number instead`)); continue; }
      found = all[0];
    }
    if (!found) { e.issues.push(err('reportingManager', `Reporting manager "${e.managerRaw}" is not in the file or in JantaHR`)); continue; }
    if (found === e || ('id' in found && found.id === e.existingId)) { e.issues.push(err('reportingManager', 'Reports to themselves')); continue; }
    target.set(e, found);
  }
  // cycles inside the file (A -> B -> A)
  for (const e of target.keys()) {
    const seen = new Set<PlannedEmployee>([e]);
    let cur = target.get(e);
    while (cur && 'row' in cur) {
      if (seen.has(cur)) { e.issues.push(err('reportingManager', `Reporting line loops back (rows ${[...seen].map((x) => x.row).join(' -> ')})`)); break; }
      seen.add(cur);
      cur = target.get(cur);
    }
  }

  // a row whose manager cannot be imported cannot be imported either; repeat until nothing changes
  const isBlocked = (e: PlannedEmployee) => e.issues.some((i) => i.level === 'error');
  for (let changed = true; changed;) {
    changed = false;
    for (const [e, mgr] of target) {
      if (isBlocked(e) || !('row' in mgr)) continue;
      if (mgr.action === 'skip') { e.issues.push(err('reportingManager', `Reporting manager ${mgr.employeeCode} (row ${mgr.row}) has left; clear or change the manager`)); changed = true; }
      else if (isBlocked(mgr)) { e.issues.push(err('reportingManager', `Reporting manager ${mgr.employeeCode} (row ${mgr.row}) has errors; fix that row first`)); changed = true; }
    }
  }
  for (const [e, mgr] of target) e.manager = 'row' in mgr ? { employeeCode: mgr.employeeCode, existingId: mgr.existingId } : { employeeCode: mgr.employeeCode, existingId: mgr.id };

  for (const e of employees) e.blocked = e.action !== 'skip' && isBlocked(e);

  // ---- company-wide checks ---------------------------------------------------
  const toCreate = live().filter((e) => !e.blocked && e.action === 'create').length;
  if (ctx.seats.limit !== null && ctx.seats.used + toCreate > ctx.seats.limit) {
    global.push(err(undefined, `This import adds ${toCreate} people, but the plan has ${ctx.seats.limit} seats and ${ctx.seats.used} are in use. Add seats under Billing first.`));
  }
  const importable = live().filter((e) => !e.blocked);
  const newNames = (have: string[], pick: (e: PlannedEmployee) => string | undefined) => {
    const known = new Set(have.map(lc));
    const out = new Map<string, string>();
    for (const e of importable) {
      const n = pick(e);
      if (n && !known.has(lc(n)) && !out.has(lc(n))) out.set(lc(n), n);
    }
    return [...out.values()].sort();
  };

  return finish({
    files, fields, employees, leaveColumns, global,
    departmentsToCreate: newNames(ctx.departments, (e) => e.department),
    designationsToCreate: newNames(ctx.designations, (e) => e.designation),
    summary: empty.summary,
  });
}

function finish(p: Plan): Plan {
  const importable = p.employees.filter((e) => e.action !== 'skip' && !e.blocked);
  // problems on rows of people who have left do not need fixing: they are not imported
  const all = [...p.global, ...p.employees.filter((e) => e.action !== 'skip').flatMap((e) => e.issues)];
  p.summary = {
    rows: p.employees.length,
    create: importable.filter((e) => e.action === 'create').length,
    update: importable.filter((e) => e.action === 'update').length,
    skipLeft: p.employees.filter((e) => e.action === 'skip').length,
    blocked: p.employees.filter((e) => e.blocked).length,
    managers: importable.filter((e) => e.manager).length,
    salaries: importable.filter((e) => e.salary).length,
    leaveBalances: importable.reduce((n, e) => n + e.leave.length, 0),
    errors: all.filter((i) => i.level === 'error').length,
    warnings: all.filter((i) => i.level === 'warning').length,
  };
  return p;
}

/** Field labels, for messages and the mapping screen. */
export const fieldLabel = (kind: FileKind, field: string) => FIELDS[kind].find((f) => f.field === field)?.label ?? field;
export { normaliseHeader };
