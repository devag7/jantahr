import { Gender } from '@prisma/client';
import { parseDate, parseEmail, parseGender, parseMoney, splitName } from '../../migration/normalise';

/** The columns of the employee import template, in the template's spelling. */
export const IMPORT_COLUMNS = [
  'employeeCode', 'firstName', 'lastName', 'email', 'gender', 'dateOfJoining', 'dateOfBirth', 'department', 'designation', 'ctc', 'phone',
  'panNumber', 'aadhaarNumber', 'uanNumber', 'bankName', 'bankAccountNumber', 'ifscCode', 'employmentType', 'state',
] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Headings people write by hand or get from Excel, matched without case, spaces or punctuation ("Date of Joining",
 * "DOJ", "Email ID"). The template's own spelling always matches.
 */
const ALIASES: Record<string, ImportColumn> = {
  ...Object.fromEntries(IMPORT_COLUMNS.map((c) => [key(c), c])),
  empcode: 'employeeCode', employeeid: 'employeeCode', empid: 'employeeCode', code: 'employeeCode',
  first: 'firstName', last: 'lastName', surname: 'lastName',
  emailid: 'email', emailaddress: 'email', workemail: 'email', officialemail: 'email',
  sex: 'gender',
  doj: 'dateOfJoining', joiningdate: 'dateOfJoining', dateofjoin: 'dateOfJoining', joinedon: 'dateOfJoining',
  dob: 'dateOfBirth', birthdate: 'dateOfBirth',
  annualctc: 'ctc', ctcannual: 'ctc', ctcperannum: 'ctc', salary: 'ctc',
  mobile: 'phone', mobilenumber: 'phone', phonenumber: 'phone', contactnumber: 'phone',
  pan: 'panNumber', panno: 'panNumber', aadhaar: 'aadhaarNumber', aadhar: 'aadhaarNumber', aadharnumber: 'aadhaarNumber',
  uan: 'uanNumber', uanno: 'uanNumber', bank: 'bankName', accountnumber: 'bankAccountNumber', accountno: 'bankAccountNumber',
  bankaccount: 'bankAccountNumber', ifsc: 'ifscCode', ifsccode: 'ifscCode',
};

/** A single name column ("Name", "Employee Name") is split into first and last name when there is no first-name column. */
const FULL_NAME = new Set(['name', 'fullname', 'employeename']);

export interface ImportRow {
  employeeCode?: string; firstName: string; middleName?: string; lastName: string; email: string; gender: Gender; dateOfJoining: string; dateOfBirth?: string;
  department?: string; designation?: string; ctc?: number; phone?: string; panNumber?: string; aadhaarNumber?: string; uanNumber?: string;
  bankName?: string; bankAccountNumber?: string; ifscCode?: string; employmentType: string; state?: string;
}

/**
 * One CSV row as the import needs it, or the reasons it cannot go in, in words a person can act on. Dates are read
 * the way Excel in India writes them (15/03/2021, 15-Mar-2021, 2021-03-15), so a sheet saved as CSV imports as is.
 */
export function normaliseImportRow(raw: Record<string, string>): { row?: ImportRow; errors: string[]; email?: string } {
  const r: Partial<Record<ImportColumn, string>> = {};
  let fullName = '';
  for (const [h, v] of Object.entries(raw)) {
    const k = key(h);
    if (FULL_NAME.has(k)) fullName ||= (v ?? '').trim();
    const col = ALIASES[k];
    if (col && !r[col]) r[col] = (v ?? '').trim();
  }
  let middleName: string | undefined;
  if (!r.firstName && fullName) {
    const n = splitName(fullName);
    r.firstName = n.firstName;
    middleName = n.middleName;
    r.lastName ||= n.lastName;
  }
  const errors: string[] = [];
  if (!r.firstName) errors.push('First name is missing');
  const email = parseEmail(r.email ?? '');
  if (!r.email) errors.push('Email is missing');
  else if (email.error) errors.push(email.error);
  const doj = parseDate(r.dateOfJoining ?? '');
  if (!r.dateOfJoining) errors.push('Date of joining is missing');
  else if (doj.error) errors.push(`Date of joining: ${doj.error}`);
  const dob = parseDate(r.dateOfBirth ?? '');
  if (dob.error) errors.push(`Date of birth: ${dob.error}`);
  const gender = parseGender(r.gender ?? '');
  if (gender.error) errors.push(gender.error);
  const ctc = parseMoney(r.ctc ?? '');
  if (ctc.error) errors.push(`CTC: ${ctc.error}`);
  if (errors.length) return { errors, email: r.email || undefined };
  const opt = (v?: string) => (v ? v : undefined);
  return {
    errors, email: email.value,
    row: {
      employeeCode: opt(r.employeeCode), firstName: r.firstName!, middleName, lastName: r.lastName ?? '', email: email.value!, gender: gender.value ?? 'OTHER',
      dateOfJoining: doj.value!, dateOfBirth: dob.value, department: opt(r.department), designation: opt(r.designation), ctc: ctc.value,
      phone: opt(r.phone), panNumber: opt(r.panNumber?.toUpperCase()), aadhaarNumber: opt(r.aadhaarNumber?.replace(/\s/g, '')), uanNumber: opt(r.uanNumber),
      bankName: opt(r.bankName), bankAccountNumber: opt(r.bankAccountNumber), ifscCode: opt(r.ifscCode?.toUpperCase()),
      employmentType: r.employmentType || 'Full-time', state: opt(r.state),
    },
  };
}
