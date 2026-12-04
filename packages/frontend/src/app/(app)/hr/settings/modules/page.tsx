'use client';
import * as React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { SaveBar } from '@/components/common/field';
import { PageHeader } from '@/components/common/page-header';
import { QueryBoundary } from '@/components/common/states';
import { useAuth } from '@/hooks/auth/use-auth';
import { useCompany, useCompanyModules, useLeaveYearPreview, useSetCompanyModules, useSetLeaveYear } from '@/hooks/org/use-org';
import { NativeSelect } from '@/components/ui/native-select';
import { ConfirmModal } from '@/components/common/modal';
import type { FeatureKey } from '@/types/billing';
import type { CompanyModules } from '@/types/org';

/** Short names for the switches; the long descriptions come from the plan catalogue. */
const NAMES: Partial<Record<FeatureKey, string>> = {
  core: 'Employees and documents', selfService: 'Employee self-service', privacy: 'Privacy tools', leave: 'Leave', googleSignIn: 'Google sign-in',
  attendance: 'Attendance', payroll: 'Payroll', statutory: 'Statutory filings', lifecycle: 'Onboarding and exits', expenses: 'Expenses and travel',
  helpdesk: 'Helpdesk', performance: 'Performance', recruitment: 'Recruitment', analytics: 'Reports and analytics', aiAssistant: 'AI policy answers', biometric: 'Biometric devices',
};
const nameOf = (k: FeatureKey) => NAMES[k] ?? k;

/**
 * Settings > Modules. The Super Admin switches whole modules off for the company: they disappear from every menu,
 * Home and the phone app, and their API refuses requests. Nothing is deleted; switching back on restores everything.
 */
export default function ModulesPage() {
  const { user } = useAuth();
  const q = useCompanyModules();
  const canEdit = user?.role === 'SUPER_ADMIN';
  return (
    <div className="space-y-6">
      <PageHeader
        title="Modules"
        description="Switch off the parts of JantaHR your company does not use. They disappear for everyone, on the web and in the phone app. Nothing is deleted: switch a module back on and everything is as it was."
        actions={<Button variant="outline" asChild><Link href="/hr/settings">Back to settings</Link></Button>}
      />
      {!canEdit && (
        <p role="status" className="rounded-lg border bg-card px-5 py-3 text-caption text-muted-foreground">Only the Super Admin can switch modules on or off. You can see what is on.</p>
      )}
      <QueryBoundary query={q} rows={8}>{(d) => <ModulesForm data={d} canEdit={canEdit} />}</QueryBoundary>
      <LeaveYearCard canEdit={canEdit} />
    </div>
  );
}

const PATTERNS = [{ month: 1, label: 'January to December' }, { month: 4, label: 'April to March' }];

/**
 * The leave year: January-December or April-March. Switching shows exactly what happens first (the running year is
 * stretched to the day before the new pattern begins, so nothing lapses), and only the Super Admin can confirm it.
 */
function LeaveYearCard({ canEdit }: { canEdit: boolean }) {
  const company = useCompany();
  const current = company.data?.leaveYearStartMonth ?? 1;
  const [pick, setPick] = React.useState(current);
  React.useEffect(() => setPick(current), [current]);
  const preview = useLeaveYearPreview(pick, canEdit && pick !== current);
  const save = useSetLeaveYear();
  const [confirm, setConfirm] = React.useState(false);
  const p = preview.data;
  return (
    <Card>
      <CardHeader><CardTitle>Leave year</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-caption text-muted-foreground">When yearly leave is granted, carried forward and encashed. Holidays, tax and payroll months are not affected.</p>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="ly" className="text-caption font-semibold">Leave year runs</label>
          <NativeSelect id="ly" className="w-56" value={pick} disabled={!canEdit || save.isPending} onChange={(e) => setPick(Number(e.target.value))}>
            {PATTERNS.map((o) => <option key={o.month} value={o.month}>{o.label}{o.month === current ? ' (current)' : ''}</option>)}
          </NativeSelect>
        </div>
        {!canEdit && <p className="text-caption text-muted-foreground">Only the Super Admin can change the leave year.</p>}
        {canEdit && pick !== current && (
          preview.isLoading ? <p className="text-caption text-muted-foreground">Working out what changes…</p>
          : p ? (
            <div className="space-y-3 rounded-md border bg-muted/40 p-3 text-caption">
              <p>{p.message}</p>
              {!!p.allocations && <p className="text-muted-foreground">{p.allocations} leave balance(s) for {p.employees} employee(s) are stretched.</p>}
              {p.blocked && <p role="alert" className="text-destructive">{p.blocked}</p>}
              <div className="flex gap-2">
                <Button disabled={!!p.blocked || save.isPending} onClick={() => setConfirm(true)}>Switch to {PATTERNS.find((o) => o.month === pick)?.label}</Button>
                <Button variant="outline" disabled={save.isPending} onClick={() => setPick(current)}>Cancel</Button>
              </div>
            </div>
          ) : null
        )}
        <ConfirmModal
          open={confirm} onOpenChange={setConfirm} title="Change the leave year?" confirmLabel="Yes, change it" loading={save.isPending}
          description={p?.message ?? ''}
          onConfirm={() => save.mutate(pick, { onSuccess: () => setConfirm(false) })}
        />
      </CardContent>
    </Card>
  );
}

function ModulesForm({ data, canEdit }: { data: CompanyModules; canEdit: boolean }) {
  const save = useSetCompanyModules();
  const saved = React.useMemo(() => data.modules.filter((m) => m.switchedOff).map((m) => m.key), [data]);
  const [off, setOff] = React.useState<FeatureKey[]>(saved);
  React.useEffect(() => setOff(saved), [saved]);

  // a module is effectively off when it is switched off or a module it needs is off
  const isOff = (k: FeatureKey): boolean => off.includes(k) || (data.modules.find((m) => m.key === k)?.dependsOn ?? []).some((p) => off.includes(p));
  const toggle = (k: FeatureKey, on: boolean) => setOff((cur) => (on ? cur.filter((x) => x !== k) : [...cur, k]));
  const dirty = off.length !== saved.length || off.some((k) => !saved.includes(k));
  const turningOff = off.filter((k) => !saved.includes(k));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <Card>
        <CardHeader><CardTitle>Modules you can switch off</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y">
            {data.modules.map((m) => {
              const blockedBy = m.dependsOn.filter((p) => off.includes(p));
              const on = !isOff(m.key);
              const id = `mod-${m.key}`;
              return (
                <li key={m.key} className="flex items-center gap-4 px-6 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-body font-semibold">
                      <label htmlFor={id}>{nameOf(m.key)}</label>
                      {!m.inPlan && <Badge variant="muted"><Lock className="mr-1 h-3 w-3" aria-hidden />Not in your plan</Badge>}
                    </p>
                    <p id={`${id}-d`} className="mt-0.5 text-caption text-muted-foreground">
                      {m.label}
                      {blockedBy.length > 0 && <> · Off because {blockedBy.map(nameOf).join(' and ')} is off.</>}
                      {m.dependents.length > 0 && <> · Switching it off also switches off {m.dependents.map(nameOf).join(' and ')}.</>}
                    </p>
                  </div>
                  <Switch id={id} aria-describedby={`${id}-d`} checked={on} disabled={!canEdit || blockedBy.length > 0 || save.isPending} onCheckedChange={(v) => toggle(m.key, v)} />
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Always on</CardTitle></CardHeader>
          <CardContent>
            <p className="text-caption text-muted-foreground">Every company needs these, and privacy tools are a legal duty under the DPDP Act.</p>
            <ul className="mt-3 space-y-1.5 text-caption">{data.mandatory.map((m) => <li key={m.key} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />{nameOf(m.key)}</li>)}</ul>
          </CardContent>
        </Card>
      </div>
      {canEdit && (
        <div className="lg:col-span-2">
          <SaveBar>
            <p className="mr-auto min-w-0 text-caption text-muted-foreground">
              {turningOff.length > 0
                ? <>Switching off <span className="font-semibold text-foreground">{turningOff.map(nameOf).join(', ')}</span> hides {turningOff.length === 1 ? 'it' : 'them'} for everyone straight away. Waiting requests stay saved.</>
                : dirty ? 'Ready to save.' : 'No changes yet.'}
            </p>
            <Button variant="outline" disabled={!dirty || save.isPending} onClick={() => setOff(saved)}>Undo</Button>
            <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(off)}>Save</Button>
          </SaveBar>
        </div>
      )}
    </div>
  );
}
