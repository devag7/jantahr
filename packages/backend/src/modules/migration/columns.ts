/**
 * greytHR column names, and how they map to JantaHR fields.
 *
 * greytHR builds its import templates and reports per customer (Query Builder, report "Options", the importer's
 * "Mapped To" step), so headers differ from one company to the next. The aliases below cover the names greytHR's own
 * help pages use (verbatim ones are marked with a trailing comment `// greytHR help`) plus the usual variants seen in
 * Indian HR spreadsheets. Matching is on a normalised header, and the admin screen lets the person running the
 * migration correct any column before importing. Sources: docs/greythr-migration.md.
 */

export type FileKind = 'employees' | 'salary' | 'leave';

export interface FieldDef { field: string; label: string; aliases: string[]; required?: boolean }

/** Lower case, words only; common abbreviations folded ("No." / "Number" -> "no", "Dt" -> "date"). */
export function normaliseHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((w) => ({ number: 'no', num: 'no', nbr: 'no', dt: 'date', emp: 'employee', empl: 'employee' } as Record<string, string>)[w] ?? w)
    .join(' ')
    .trim();
}

export const EMPLOYEE_FIELDS: FieldDef[] = [
  { field: 'employeeCode', label: 'Employee number', required: true, aliases: ['Employee Number' /* greytHR help */, 'Employee No', 'Emp No', 'Emp Code', 'Employee Code', 'Employee ID', 'Emp ID', 'Staff ID', 'ECode', 'E Code', 'Code'] },
  { field: 'fullName', label: 'Full name', aliases: ['Employee Name' /* greytHR help */, 'Name', 'Full Name', 'Emp Name', 'Name of Employee'] },
  { field: 'firstName', label: 'First name', aliases: ['First Name', 'Given Name'] },
  { field: 'middleName', label: 'Middle name', aliases: ['Middle Name'] },
  { field: 'lastName', label: 'Last name', aliases: ['Last Name', 'Surname', 'Family Name'] },
  { field: 'email', label: 'Work email (sign-in)', required: true, aliases: ['Email' /* greytHR help */, 'Email ID', 'Email Address', 'Official Email', 'Official Email ID', 'Work Email', 'Office Email', 'Company Email'] },
  { field: 'personalEmail', label: 'Personal email', aliases: ['Personal Email', 'Personal Email ID', 'Personal Email Address'] },
  { field: 'phone', label: 'Mobile', aliases: ['Mobile', 'Mobile No', 'Mobile Number', 'Phone', 'Phone No', 'Phone Number', 'Contact No', 'Contact Number', 'Mobile Phone'] },
  { field: 'gender', label: 'Gender', aliases: ['Gender' /* greytHR help */, 'Sex'] },
  { field: 'dateOfBirth', label: 'Date of birth', aliases: ['Date Of Birth' /* greytHR help */, 'DOB' /* greytHR help */, 'Birth Date', 'Birthday'] },
  { field: 'dateOfJoining', label: 'Date of joining', required: true, aliases: ['Joined On' /* greytHR help */, 'Date of Joining', 'DOJ', 'Joining Date', 'Date Joined', 'First Hired Date' /* greytHR help */, 'Hire Date', 'Hired On'] },
  { field: 'dateOfConfirmation', label: 'Confirmation date', aliases: ['Confirmation Date' /* greytHR help */, 'Date of Confirmation', 'Confirmed On'] },
  { field: 'maritalStatus', label: 'Marital status', aliases: ['Marital Status' /* greytHR help */] },
  { field: 'bloodGroup', label: 'Blood group', aliases: ['Blood Group' /* greytHR help */] },
  { field: 'fatherName', label: "Father's name", aliases: ["Father's Name" /* greytHR help */, 'Father Name'] },
  { field: 'spouseName', label: 'Spouse name', aliases: ['Spouse Name', "Spouse's Name"] },
  { field: 'nationality', label: 'Nationality', aliases: ['Nationality' /* greytHR help */] },
  { field: 'department', label: 'Department', aliases: ['Department' /* greytHR help */, 'Dept', 'Department Name'] },
  { field: 'designation', label: 'Designation', aliases: ['Designation' /* greytHR help */, 'Job Title', 'Title', 'Position', 'Role'] },
  { field: 'location', label: 'Work location', aliases: ['Location' /* greytHR help */, 'Work Location', 'Branch', 'Office Location', 'Office'] },
  { field: 'state', label: 'State (for PT)', aliases: ['State', 'Work State', 'Location State', 'PT State', 'Professional Tax State'] },
  { field: 'city', label: 'City', aliases: ['City'] },
  { field: 'currentAddress', label: 'Current address', aliases: ['Current Address', 'Present Address', 'Address', 'Communication Address'] },
  { field: 'permanentAddress', label: 'Permanent address', aliases: ['Permanent Address'] },
  { field: 'pincode', label: 'Pincode', aliases: ['Pincode', 'Pin Code', 'PIN', 'Zip', 'Postal Code'] },
  { field: 'employmentType', label: 'Employment type', aliases: ['Employment Type', 'Employee Type', 'Category', 'Employee Category', 'Type of Employment'] },
  { field: 'reportingManager', label: 'Reporting manager', aliases: ['Reporting Manager', 'Manager', 'Reports To', 'Reporting To', 'Reporting Manager Name', 'Manager Name', 'Reporting Manager Employee No', 'Reporting Manager Code', 'Manager Employee No', 'Manager Code', 'Manager ID'] },
  { field: 'panNumber', label: 'PAN', aliases: ['PAN' /* greytHR help */, 'PAN Number', 'PAN No', 'Permanent Account Number' /* greytHR help */] },
  { field: 'aadhaarNumber', label: 'Aadhaar', aliases: ['Aadhaar' /* greytHR help */, 'Aadhaar Number', 'Aadhaar No', 'Aadhar', 'Aadhar Number', 'Aadhar No', 'UID'] },
  { field: 'uanNumber', label: 'UAN', aliases: ['UAN' /* greytHR help */, 'UAN Number', 'UAN No', 'Universal Account Number'] },
  { field: 'pfAccountNumber', label: 'PF number', aliases: ['PF Number' /* greytHR help */, 'PF No', 'PF Account Number', 'EPF Number', 'EPF No'] },
  { field: 'esicNumber', label: 'ESI number', aliases: ['ESI Number' /* greytHR help */, 'ESI No', 'ESIC Number', 'ESIC No', 'ESI IP Number', 'IP Number'] },
  { field: 'bankName', label: 'Bank name', aliases: ['Bank Name' /* greytHR help */, 'Bank'] },
  { field: 'bankAccountNumber', label: 'Bank account number', aliases: ['Bank Account Number' /* greytHR help */, 'Bank Account No' /* greytHR help */, 'Account Number', 'Account No', 'Bank AC No', 'Bank A C No', 'AC No'] },
  { field: 'ifscCode', label: 'IFSC', aliases: ['IFSC Code' /* greytHR help */, 'IFSC', 'Bank IFSC', 'Bank IFSC Code'] },
  { field: 'bankBranch', label: 'Bank branch', aliases: ['Bank Branch' /* greytHR help */, 'Branch Name'] },
  { field: 'ctc', label: 'Annual CTC', aliases: ['CTC', 'Annual CTC', 'CTC Per Annum', 'CTC Annual', 'Yearly CTC', 'Annual Fixed Pay', 'Fixed CTC', 'CTC PA'] },
  { field: 'ctcMonthly', label: 'Monthly CTC', aliases: ['Monthly CTC', 'CTC Per Month', 'CTC Monthly', 'CTC PM'] },
  { field: 'taxRegime', label: 'Tax regime', aliases: ['Tax Regime', 'Regime', 'Income Tax Regime'] },
  { field: 'status', label: 'Employee status', aliases: ['Status', 'Employee Status', 'Employment Status'] },
  { field: 'dateOfLeaving', label: 'Date of leaving', aliases: ['Date of Leaving', 'Leaving Date', 'Last Working Day', 'LWD', 'Exit Date', 'Relieving Date', 'Date of Exit', 'Left On'] },
];

export const SALARY_FIELDS: FieldDef[] = [
  { field: 'employeeCode', label: 'Employee number', required: true, aliases: EMPLOYEE_FIELDS[0].aliases },
  { field: 'ctc', label: 'Annual CTC', aliases: EMPLOYEE_FIELDS.find((f) => f.field === 'ctc')!.aliases },
  { field: 'ctcMonthly', label: 'Monthly CTC', aliases: EMPLOYEE_FIELDS.find((f) => f.field === 'ctcMonthly')!.aliases },
  { field: 'effectiveFrom', label: 'Effective from', aliases: ['Effective From', 'Effective Date', 'With Effect From', 'WEF', 'Revision Date', 'Effective From Date'] },
  { field: 'taxRegime', label: 'Tax regime', aliases: ['Tax Regime', 'Regime', 'Income Tax Regime'] },
];

export const LEAVE_FIELDS: FieldDef[] = [
  { field: 'employeeCode', label: 'Employee number', required: true, aliases: EMPLOYEE_FIELDS[0].aliases },
  { field: 'leaveType', label: 'Leave type (one row per type)', aliases: ['Leave Type', 'Leave Name', 'Leave', 'Leave Code', 'Type'] },
  { field: 'balance', label: 'Closing balance', aliases: ['Closing Balance' /* greytHR leave report */, 'Balance', 'Available', 'Available Balance', 'Current Balance', 'Leave Balance', 'Closing Bal'] },
];

export const FIELDS: Record<FileKind, FieldDef[]> = { employees: EMPLOYEE_FIELDS, salary: SALARY_FIELDS, leave: LEAVE_FIELDS };

/** field -> header (as it appears in the file) */
export type ColumnMap = Record<string, string>;

const aliasIndex = (kind: FileKind) => {
  const m = new Map<string, string>();
  for (const f of FIELDS[kind]) for (const a of [f.field, f.label, ...f.aliases]) if (!m.has(normaliseHeader(a))) m.set(normaliseHeader(a), f.field);
  return m;
};

/**
 * The header row is the first row (within the first 15) where at least three cells name known fields.
 * greytHR reports can carry a company name and report title above the real header.
 */
export function findHeaderRow(rows: string[][], kind: FileKind): number {
  // salary and leave files also carry employee columns (name, department); a leave file's own columns are leave codes
  const idx = new Map([...aliasIndex('employees'), ...aliasIndex(kind)]);
  const known = (c: string) => idx.has(normaliseHeader(c)) || (kind === 'leave' && /^([a-z]{1,3}l|lop|lwp)( balance| closing balance)?$|\bleave\b/.test(normaliseHeader(c)));
  const need = kind === 'employees' ? 3 : 2;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    if (rows[i].filter((c) => c.trim() && known(c)).length >= need) return i;
  }
  return 0;
}

/** Suggested mapping for a header row; an explicit override wins (an empty string means "do not use this field"). */
export function mapColumns(headers: string[], kind: FileKind, override: Record<string, string | null> = {}): ColumnMap {
  const idx = aliasIndex(kind);
  const out: ColumnMap = {};
  for (const h of headers) {
    const field = idx.get(normaliseHeader(h));
    if (field && !out[field]) out[field] = h;
  }
  for (const [field, header] of Object.entries(override)) {
    if (!FIELDS[kind].some((f) => f.field === field)) continue;
    if (!header) delete out[field];
    else if (headers.includes(header)) out[field] = header;
  }
  return out;
}
