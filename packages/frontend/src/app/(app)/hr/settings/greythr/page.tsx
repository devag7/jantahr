'use client';
import * as React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Progress } from '@/components/ui/progress';
import { Field, FormGrid } from '@/components/common/field';
import { Modal } from '@/components/common/modal';
import { PageHeader } from '@/components/common/page-header';
import { Spinner } from '@/components/common/states';
import { FILE_SLOTS, FileSlot, IssueList, LeaveTypesCard, MappingCard, readAsBase64, RowsTable, tooBig } from '@/components/migration/greythr-parts';
import { useAuth } from '@/hooks/auth/use-auth';
import { errorMessage } from '@/lib/api/client';
import { ADMIN, can } from '@/lib/permissions';
import { migrationService } from '@/services/migration/migration.service';
import type { MigrationFile, MigrationFileKind, MigrationOptions, MigrationPreview, MigrationRowResult } from '@/types/migration';

type Files = Partial<Record<MigrationFileKind, MigrationFile>>;
type Filter = 'errors' | 'notes' | 'all';
const BATCH = 15; // people per request: each new one is a sign-in account plus several writes, well inside the 30 s timeout

export default function GreythrImportPage() {
  const { user } = useAuth();
  const [files, setFiles] = React.useState<Files>({});
  const [options, setOptions] = React.useState<MigrationOptions>({ ctcPeriod: 'annual', sendWelcomeEmail: false });
  const [preview, setPreview] = React.useState<MigrationPreview | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [filter, setFilter] = React.useState<Filter | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  const [run, setRun] = React.useState<{ phase: string; pct: number; results: MigrationRowResult[]; done: boolean; error?: string } | null>(null);
  const latest = React.useRef(0);

  const check = React.useCallback(async (f: Files, o: MigrationOptions) => {
    const list = Object.values(f).filter(Boolean) as MigrationFile[];
    if (!f.employees) { setPreview(null); return; }
    const ticket = ++latest.current;
    setChecking(true);
    setProblem(null);
    try {
      const p = await migrationService.preview(list, o);
      if (ticket === latest.current) {
        setPreview(p);
        // a structure is needed to assign salaries: pick the only one there is
        if (!o.salaryStructureId && p.choices.salaryStructures.length === 1 && p.summary.salaries === 0 && p.employees.some((e) => e.ctc)) {
          const next = { ...o, salaryStructureId: p.choices.salaryStructures[0].id };
          setOptions(next);
          void check(f, next);
        }
      }
    } catch (e) {
      if (ticket === latest.current) setProblem(errorMessage(e));
    } finally {
      if (ticket === latest.current) setChecking(false);
    }
  }, []);

  const update = (f: Files, o: MigrationOptions) => { setFiles(f); setOptions(o); setRun(null); void check(f, o); };
  const pick = async (kind: MigrationFileKind, file: File) => {
    const big = tooBig(file, Object.values(files).filter((f) => f && f.kind !== kind).reduce((n, f) => n + (f?.contentBase64.length ?? 0), 0));
    if (big) { setProblem(big); return; }
    update({ ...files, [kind]: { kind, fileName: file.name, contentBase64: await readAsBase64(file) } }, options);
  };
  const clear = (kind: MigrationFileKind) => { const f = { ...files }; delete f[kind]; update(f, options); };
  const map = (kind: MigrationFileKind, field: string, header: string) => {
    const file = files[kind];
    if (file) update({ ...files, [kind]: { ...file, mapping: { ...file.mapping, [field]: header } } }, options);
  };
  const mapLeave = (source: string, id: string) => { if (id !== '?') update(files, { ...options, leaveTypeMap: { ...options.leaveTypeMap, [source]: id } }); };
  const setOpt = (o: Partial<MigrationOptions>) => update(files, { ...options, ...o });

  const start = async () => {
    setConfirm(false);
    const list = Object.values(files).filter(Boolean) as MigrationFile[];
    const results: MigrationRowResult[] = [];
    try {
      for (const phase of ['employees', 'links'] as const) {
        for (let at = 0, done = false; !done;) {
          setRun({ phase, pct: 0, results: [...results], done: false });
          const b = await migrationService.importBatch(list, options, phase, at, BATCH);
          results.push(...b.results);
          at = b.next;
          done = b.done;
          const share = b.total ? b.next / b.total : 1;
          setRun({ phase, pct: (phase === 'employees' ? 0 : 50) + share * 50, results: [...results], done: false });
        }
      }
      setRun({ phase: 'links', pct: 100, results, done: true });
    } catch (e) {
      setRun({ phase: 'stopped', pct: 0, results, done: true, error: errorMessage(e) });
    }
    void check(files, options);
  };

  if (user && !can(user.role, ADMIN)) {
    return <><PageHeader title="Import from greytHR" /><p className="text-caption">Only a Super Admin or HR Admin can import people.</p></>;
  }

  const s = preview?.summary;
  const blocking = preview?.global.filter((g) => g.level === 'error') ?? [];
  const all = preview?.employees ?? [];
  const groups: Record<Filter, typeof all> = {
    errors: all.filter((r) => r.blocked),
    notes: all.filter((r) => !r.blocked && r.issues.some((i) => i.level === 'warning')),
    all,
  };
  // open on the rows that need fixing, if there are any
  const shown: Filter = filter ?? (groups.errors.length ? 'errors' : 'all');
  const rows = groups[shown];
  const importable = s ? s.create + s.update : 0;
  const running = !!run && !run.done;
  const created = run?.results.filter((r) => r.status === 'created').length ?? 0;
  const failed = run?.results.filter((r) => r.status === 'failed') ?? [];

  return (
    <>
      <PageHeader title="Import from greytHR" description="Move people, reporting lines, salaries and leave balances from greytHR exports. Nothing is saved until you press Import. Running it again adds what is missing and only fills empty fields: it never overwrites what is already in JantaHR." actions={<Button variant="outline" asChild><Link href="/hr/settings">Back to settings</Link></Button>} />
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>1. Upload the greytHR exports</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-4 md:grid-cols-3">
              {FILE_SLOTS.map((slot) => <FileSlot key={slot.kind} slot={slot} file={files[slot.kind]} onPick={(f) => void pick(slot.kind, f)} onClear={() => clear(slot.kind)} />)}
            </div>
            <p className="text-fine text-muted-foreground">Files go only to this company&apos;s JantaHR workspace. Dates are read day-first (15-Mar-2021 or 15/03/2021). In Excel, keep account numbers, UAN and Aadhaar as Text so no digits are lost.</p>
            {checking && <p className="flex items-center gap-2 text-caption"><Spinner />Checking every row…</p>}
            {problem && <p role="alert" className="text-caption text-destructive">{problem}</p>}
          </CardContent>
        </Card>

        {preview && (
          <>
            <MappingCard preview={preview} files={files} onMap={map} />
            <LeaveTypesCard preview={preview} map={options.leaveTypeMap ?? {}} onMap={mapLeave} />
            <Card>
              <CardHeader><CardTitle>Salary and sign-in</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <FormGrid cols={3}>
                  <Field label="Salary structure" htmlFor="st" hint="Each person's CTC is assigned on this structure. JantaHR works out the components.">
                    <NativeSelect id="st" value={options.salaryStructureId ?? ''} onChange={(e) => setOpt({ salaryStructureId: e.target.value || undefined })}>
                      <option value="">Save CTC on the profile only</option>
                      {preview.choices.salaryStructures.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                    </NativeSelect>
                  </Field>
                  <Field label="Salary effective from" htmlFor="eff" hint="Leave blank to use the file's Effective From, else the 1st of this month.">
                    <Input id="eff" type="date" value={options.salaryEffectiveFrom ?? ''} onChange={(e) => setOpt({ salaryEffectiveFrom: e.target.value || undefined })} />
                  </Field>
                  <Field label='A plain "CTC" column is' htmlFor="per">
                    <NativeSelect id="per" value={options.ctcPeriod ?? 'annual'} onChange={(e) => setOpt({ ctcPeriod: e.target.value as 'annual' | 'monthly' })}>
                      <option value="annual">Per year</option><option value="monthly">Per month</option>
                    </NativeSelect>
                  </Field>
                </FormGrid>
                <label className="flex items-start gap-2 text-caption">
                  <Checkbox checked={!!options.sendWelcomeEmail} onCheckedChange={(v) => setOpt({ sendWelcomeEmail: v === true })} />
                  <span>Email each new person a temporary password now. Leave this off to invite people later: they can sign in with Google or an email link, and HR can send a password from their profile.</span>
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>2. Check</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {s && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[['New people', s.create], ['Updates', s.update], ['Need fixing', s.blocked], ['Left (skipped)', s.skipLeft], ['Salaries', s.salaries], ['Leave balances', s.leaveBalances]].map(([l, v]) => (
                      <div key={l} className="rounded-md border p-3"><p className="text-fine text-muted-foreground">{l}</p><p className="text-title font-semibold tabular-nums">{v}</p></div>
                    ))}
                  </div>
                )}
                {(preview.departmentsToCreate.length > 0 || preview.designationsToCreate.length > 0) && (
                  <p className="text-caption text-muted-foreground">New departments: {preview.departmentsToCreate.join(', ') || 'none'}. New designations: {preview.designationsToCreate.join(', ') || 'none'}.</p>
                )}
                <IssueList issues={preview.global} />
                <div className="flex flex-wrap gap-2" role="group" aria-label="Show rows">
                  {(['errors', 'notes', 'all'] as const).map((f) => (
                    <Button key={f} size="sm" variant={shown === f ? 'default' : 'outline'} aria-pressed={shown === f} onClick={() => setFilter(f)}>
                      {f === 'errors' ? 'Errors' : f === 'notes' ? 'Notes' : 'All rows'} ({groups[f].length})
                    </Button>
                  ))}
                </div>
                <RowsTable rows={rows} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>3. Import</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-caption">{blocking.length ? 'Fix the problems above first.' : s && s.blocked ? `${s.blocked} rows with errors will be left out. Fix them in the file and run the import again to add them.` : 'Every row is ready.'}</p>
                <Button disabled={!!blocking.length || !importable || checking || running} onClick={() => setConfirm(true)}>
                  {running && <Spinner className="mr-2" />}{s && !s.create ? 'Update' : 'Import'} {importable} {importable === 1 ? 'person' : 'people'}
                </Button>
                {run && (
                  <div className="space-y-2">
                    <Progress value={run.pct} tone={run.error || failed.length ? 'warning' : 'primary'} />
                    <p className="text-caption" aria-live="polite">
                      {run.error ? `Stopped: ${run.error}. Run it again: people already added are not added twice.` : run.done ? `Done. ${created} created, ${run.results.filter((r) => r.status === 'updated').length} filled in, ${run.results.filter((r) => r.status === 'unchanged').length} already complete, ${failed.length} failed.` : run.phase === 'employees' ? 'Adding people…' : 'Setting managers, salaries and leave balances…'}
                    </p>
                    {failed.length > 0 && <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border bg-muted p-3 text-fine">{failed.map((f, i) => <li key={i}>Row {f.row} ({f.employeeCode}): {f.messages.join('; ')}</li>)}</ul>}
                    {run.done && !run.error && <Button variant="outline" asChild><Link href="/hr/employees">Open employees</Link></Button>}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <Modal open={confirm} onOpenChange={setConfirm} title={`Import ${importable} people?`} description="This writes to this company's JantaHR workspace.">
        <ul className="list-disc space-y-1 pl-5 text-caption">
          <li>{s?.create ?? 0} new people get JantaHR sign-ins{options.sendWelcomeEmail ? ' and a welcome email with a temporary password' : '; no emails are sent'}.</li>
          <li>{s?.update ?? 0} people already in JantaHR get only their empty fields filled from the file; nothing there is overwritten.</li>
          <li>{s?.managers ?? 0} reporting lines, {s?.salaries ?? 0} salaries and {s?.leaveBalances ?? 0} opening leave balances are set where JantaHR has none yet.</li>
        </ul>
        <div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button><Button onClick={() => void start()}>Import</Button></div>
      </Modal>
    </>
  );
}
