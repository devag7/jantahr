'use client';
import * as React from 'react';
import { CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/native-select';
import type { MigrationFile, MigrationFileKind, MigrationIssue, MigrationPreview, MigrationRow } from '@/types/migration';

export const FILE_SLOTS: { kind: MigrationFileKind; title: string; hint: string; required?: boolean }[] = [
  { kind: 'employees', title: 'Employee master', required: true, hint: 'greytHR: Employee > Reports (Employee Master or Basic Employee Information), exported to Excel. Include PAN, UAN, ESI, bank and reporting manager columns, with sensitive fields shown.' },
  { kind: 'salary', title: 'Salary / CTC', hint: 'Optional. One row per person with employee number and annual (or monthly) CTC; an "Effective From" column is used if present.' },
  { kind: 'leave', title: 'Leave balances', hint: 'Optional. Leave Transaction or Leave Balance report: one row per leave type (Leave Type + Closing Balance) or one column per leave type (PL, CL, SL).' },
];

/** Vercel takes request bodies up to 4.5 MB and files travel base64 (a third bigger): about 3 MB of files in all. */
const MAX_TOTAL_BASE64 = 4_000_000;

/** A file as base64, for the JSON API (the server reads .xlsx and .csv). */
export function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function FileSlot({ slot, file, onPick, onClear }: { slot: (typeof FILE_SLOTS)[number]; file?: MigrationFile; onPick: (f: File) => void; onClear: () => void }) {
  const id = `file-${slot.kind}`;
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-4">
      <div className="flex items-center gap-2">
        <FileSpreadsheet className="h-4 w-4 text-muted-foreground" aria-hidden />
        <p className="font-semibold">{slot.title}</p>
        {slot.required ? <Badge variant="outline">Required</Badge> : <Badge variant="muted">Optional</Badge>}
      </div>
      <p className="text-fine text-muted-foreground">{slot.hint}</p>
      {file ? (
        <div className="mt-auto flex items-center gap-2 text-caption">
          <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
          <span className="min-w-0 truncate">{file.fileName}</span>
          <Button variant="ghost" size="sm" onClick={onClear} aria-label={`Remove ${file.fileName}`}><X className="h-4 w-4" /></Button>
        </div>
      ) : (
        <label htmlFor={id} className="mt-auto inline-flex cursor-pointer items-center gap-1 text-caption text-primary hover:underline">
          <Upload className="h-4 w-4" aria-hidden />Choose .xlsx or .csv
          <input id={id} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="sr-only"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }} />
        </label>
      )}
    </div>
  );
}

/** `others`: base64 length of the files already chosen. */
export function tooBig(f: File, others = 0) {
  return Math.ceil(f.size / 3) * 4 + others > MAX_TOTAL_BASE64
    ? `${f.name} is ${(f.size / 1e6).toFixed(1)} MB; all files together can be about 3 MB. Remove columns JantaHR does not use, or split the people into two files and import them one after the other.`
    : null;
}

/** One select per JantaHR field: which column of the file holds it. */
export function MappingCard({ preview, files, onMap }: { preview: MigrationPreview; files: Partial<Record<MigrationFileKind, MigrationFile>>; onMap: (kind: MigrationFileKind, field: string, header: string) => void }) {
  return (
    <Card>
      <CardHeader><CardTitle>Columns</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <p className="text-caption text-muted-foreground">JantaHR matched these columns by name. greytHR reports differ between companies, so check each one and correct it where it is wrong.</p>
        {preview.files.map((f) => {
          const missing = preview.fields[f.kind].filter((x) => x.required && !f.mapping[x.field]).length;
          return (
          <details key={f.kind} open={missing > 0} className="group space-y-3 rounded-md border p-3">
            <summary className="cursor-pointer text-caption font-semibold">
              {FILE_SLOTS.find((s) => s.kind === f.kind)?.title}: {f.fileName}{' '}
              <span className="font-normal text-muted-foreground">
                (header on row {f.headerRow}, {f.dataRows} rows, {Object.keys(f.mapping).length} columns matched{missing ? `, ${missing} required missing` : ''})
              </span>{' '}
              <span className="font-normal text-primary group-open:hidden">Check or change</span>
            </summary>
            <div className="grid gap-x-4 gap-y-2 pt-3 sm:grid-cols-2 lg:grid-cols-3">
              {preview.fields[f.kind].map((field) => {
                const id = `map-${f.kind}-${field.field}`;
                const current = files[f.kind]?.mapping?.[field.field] ?? f.mapping[field.field] ?? '';
                return (
                  <div key={field.field} className="flex flex-col gap-1">
                    <label htmlFor={id} className="text-fine text-muted-foreground">{field.label}{field.required && <span className="text-destructive"> *</span>}</label>
                    <NativeSelect id={id} value={current} onChange={(e) => onMap(f.kind, field.field, e.target.value)}>
                      <option value="">Not in this file</option>
                      {f.headers.filter(Boolean).map((h) => <option key={h} value={h}>{h}</option>)}
                    </NativeSelect>
                  </div>
                );
              })}
            </div>
            {f.unmapped.length > 0 && <p className="text-fine text-muted-foreground">Not used: {f.unmapped.join(', ')}</p>}
          </details>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function LeaveTypesCard({ preview, map, onMap }: { preview: MigrationPreview; map: Record<string, string>; onMap: (source: string, id: string) => void }) {
  if (!preview.leaveColumns.length) return null;
  return (
    <Card>
      <CardHeader><CardTitle>Leave types</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-caption text-muted-foreground">Each greytHR leave type becomes a JantaHR leave type. Balances are opening balances for {new Date().getFullYear()}; loss of pay is never carried over.</p>
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
          {preview.leaveColumns.map((c) => {
            const id = `leave-${c.source}`;
            const value = c.source in map ? map[c.source] : c.ignored ? '' : c.leaveTypeId ?? '?';
            return (
              <div key={c.source} className="flex flex-col gap-1">
                <label htmlFor={id} className="text-fine text-muted-foreground">greytHR: {c.source}</label>
                <NativeSelect id={id} value={value} onChange={(e) => onMap(c.source, e.target.value)}>
                  {value === '?' && <option value="?">Choose a leave type</option>}
                  <option value="">Ignore this column</option>
                  {preview.choices.leaveTypes.filter((t) => !t.isLWP).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </NativeSelect>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function IssueList({ issues }: { issues: MigrationIssue[] }) {
  if (!issues.length) return null;
  return (
    <ul className="space-y-1">
      {issues.map((i, n) => (
        <li key={n} className={`text-fine ${i.level === 'error' ? 'text-destructive' : 'text-warning'}`}>{i.level === 'error' ? 'Error' : 'Note'}: {i.message}</li>
      ))}
    </ul>
  );
}

const ACTION: Record<MigrationRow['action'], { label: string; variant: 'success' | 'info' | 'muted' }> = {
  create: { label: 'New', variant: 'success' }, update: { label: 'In JantaHR: fills empty fields', variant: 'info' }, skip: { label: 'Left: skipped', variant: 'muted' },
};
const inr = (n?: number) => (n === undefined ? '' : `₹${n.toLocaleString('en-IN')}`);

export function RowsTable({ rows }: { rows: MigrationRow[] }) {
  if (!rows.length) return <p className="text-caption text-muted-foreground">Nothing to show.</p>;
  return (
    <>
    {/* phones: one card per row, problems first under the name */}
    <ul className="space-y-3 md:hidden">
      {rows.map((r) => (
        <li key={r.row} className="space-y-1 rounded-md border p-3 text-fine">
          <p className="font-semibold">{r.name || '(no name)'} <span className="font-normal text-muted-foreground">{r.employeeCode} · row {r.row}</span></p>
          <Badge variant={r.blocked ? 'destructive' : ACTION[r.action].variant} className="px-0">{r.blocked ? 'Not imported until fixed' : ACTION[r.action].label}</Badge>
          <IssueList issues={r.issues} />
          <p className="text-muted-foreground">{[r.designation, r.department, r.manager && `reports to ${r.manager.employeeCode}`, r.salary && inr(r.salary.ctc)].filter(Boolean).join(' · ')}</p>
        </li>
      ))}
    </ul>
    <div className="hidden overflow-x-auto rounded-md border md:block">
      <table className="w-full min-w-[760px] text-fine">
        <thead className="bg-muted text-left text-muted-foreground">
          <tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">Person</th><th className="px-3 py-2">Job</th><th className="px-3 py-2">Manager</th><th className="px-3 py-2">Pay and leave</th><th className="px-3 py-2">Checks</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.row} className="border-t align-top">
              <td className="px-3 py-2 tabular-nums">{r.row}</td>
              <td className="px-3 py-2">
                <p className="font-semibold">{r.name || '(no name)'} <span className="font-normal text-muted-foreground">{r.employeeCode}</span></p>
                <p className="text-muted-foreground">{r.email}</p>
                <Badge variant={r.blocked ? 'destructive' : ACTION[r.action].variant} className="px-0">{r.blocked ? 'Not imported until fixed' : ACTION[r.action].label}</Badge>
              </td>
              <td className="px-3 py-2">{[r.designation, r.department].filter(Boolean).join(', ')}<p className="text-muted-foreground">{[r.dateOfJoining && `Joined ${r.dateOfJoining}`, r.state].filter(Boolean).join(' · ')}</p></td>
              <td className="px-3 py-2">{r.manager ? r.manager.employeeCode : r.managerRaw ? <span className="text-destructive">{r.managerRaw}</span> : '-'}</td>
              <td className="px-3 py-2">
                {r.salary ? <p>{inr(r.salary.ctc)} a year from {r.salary.fromDate}{r.salary.taxRegime ? `, ${r.salary.taxRegime.toLowerCase()} regime` : ''}</p> : r.ctc ? <p>{inr(r.ctc)} a year (profile only)</p> : null}
                {r.leave.length > 0 && <p className="text-muted-foreground">{r.leave.map((l) => `${l.leaveType} ${l.balance}`).join(', ')}</p>}
                <p className="text-muted-foreground">{(['pan', 'uan', 'esi', 'bank'] as const).filter((k) => r.has[k]).map((k) => k.toUpperCase()).join(' · ')}</p>
              </td>
              <td className="px-3 py-2"><IssueList issues={r.issues} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
