/** greytHR migration: the dry-run plan and import batches the API returns (see backend modules/migration). */
export type MigrationFileKind = 'employees' | 'salary' | 'leave';

export interface MigrationFile { kind: MigrationFileKind; fileName: string; contentBase64: string; mapping?: Record<string, string> }
export interface MigrationOptions {
  salaryStructureId?: string;
  salaryEffectiveFrom?: string;
  ctcPeriod?: 'annual' | 'monthly';
  leaveTypeMap?: Record<string, string>;
  sendWelcomeEmail?: boolean;
}

export interface MigrationIssue { level: 'error' | 'warning'; field?: string; message: string }
export interface MigrationFileSummary { kind: MigrationFileKind; fileName: string; headerRow: number; headers: string[]; mapping: Record<string, string>; unmapped: string[]; dataRows: number }
export interface MigrationRow {
  row: number; employeeCode: string; email: string; name: string; action: 'create' | 'update' | 'skip'; blocked: boolean;
  department?: string; designation?: string; managerRaw?: string; manager?: { employeeCode: string };
  dateOfJoining?: string; gender?: string; state?: string; ctc?: number;
  salary?: { ctc: number; fromDate: string; taxRegime?: string };
  leave: { leaveTypeId: string; leaveType: string; balance: number }[];
  has: { pan: boolean; aadhaar: boolean; uan: boolean; esi: boolean; bank: boolean };
  issues: MigrationIssue[];
  self?: boolean;
}
export interface MigrationPreview {
  files: MigrationFileSummary[];
  fields: Record<MigrationFileKind, { field: string; label: string; required: boolean }[]>;
  employees: MigrationRow[];
  departmentsToCreate: string[];
  designationsToCreate: string[];
  leaveColumns: { source: string; leaveTypeId?: string; leaveType?: string; ignored?: boolean }[];
  global: MigrationIssue[];
  summary: { rows: number; create: number; update: number; skipLeft: number; blocked: number; managers: number; salaries: number; leaveBalances: number; errors: number; warnings: number };
  choices: { leaveTypes: { id: string; name: string; isLWP: boolean }[]; salaryStructures: { id: string; name: string }[] };
}

export interface MigrationRowResult { row: number; employeeCode: string; name: string; status: 'created' | 'updated' | 'unchanged' | 'linked' | 'failed' | 'skipped'; messages: string[] }
export interface MigrationBatch { phase: 'employees' | 'links'; total: number; start: number; next: number; done: boolean; results: MigrationRowResult[] }
