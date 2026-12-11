'use client';
import * as React from 'react';
import { Field, FormGrid } from '@/components/common/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { ESI_WAGE_CEILING, PF_CEILING, codeWages, esi, pf, rupees } from '@/lib/calculators/payroll-calc';
import { ResultTable, parseRupees, type ResultRow } from './result-table';

/** PF and ESI for one employee's month: both sides of each contribution, with the labour codes' 50% wage rule. */
export function PfEsiCalculator() {
  const [basic, setBasic] = React.useState('20,000');
  const [gross, setGross] = React.useState('40,000');
  const [capped, setCapped] = React.useState('capped');

  const b = parseRupees(basic);
  const g = Math.max(parseRupees(gross), b);
  const wages = codeWages(b, g);
  const p = pf(wages.wages, capped === 'capped');
  const e = esi(g);

  const rows: ResultRow[] = [
    { label: 'PF wages', value: rupees(p.pfWages), note: wages.topUp > 0 ? `Basic + DA plus ${rupees(wages.topUp)}, because allowances are over half of pay` : capped === 'capped' && wages.wages > PF_CEILING ? `Capped at the ${rupees(PF_CEILING)} ceiling` : undefined },
    { label: 'Employee PF (12%)', value: rupees(p.employeeEpf), strong: true },
    { label: 'Employer to pension, EPS (8.33%)', value: rupees(p.employerEps) },
    { label: 'Employer to PF account', value: rupees(p.employerEpf) },
    { label: 'EDLI and admin charges (0.5% each)', value: rupees(p.edli + p.adminCharges) },
    { label: 'Employer PF cost', value: rupees(p.employerCost), strong: true },
    e.covered
      ? { label: 'Employee ESI (0.75%)', value: rupees(e.employee), strong: true }
      : { label: 'ESI', value: 'Not covered', note: `Gross pay is over ${rupees(ESI_WAGE_CEILING)} a month` },
    ...(e.covered ? [{ label: 'Employer ESI (3.25%)', value: rupees(e.employer), strong: true }] : []),
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form aria-label="PF and ESI calculator" className="rounded-lg border bg-card p-6 sm:p-8" onSubmit={(ev) => ev.preventDefault()}>
        <div className="space-y-5">
          <FormGrid cols={1}>
            <Field label="Basic + DA a month (₹)" htmlFor="pf-basic" hint="Include retaining allowance if you pay one." hintId="pf-basic-hint">
              <Input id="pf-basic" inputMode="numeric" value={basic} onChange={(ev) => setBasic(ev.target.value)} aria-describedby="pf-basic-hint" />
            </Field>
            <Field label="Gross pay a month (₹)" htmlFor="pf-gross" hint="Basic, DA and every allowance, before deductions." hintId="pf-gross-hint">
              <Input id="pf-gross" inputMode="numeric" value={gross} onChange={(ev) => setGross(ev.target.value)} aria-describedby="pf-gross-hint" />
            </Field>
            <Field label="PF is paid on" htmlFor="pf-cap">
              <NativeSelect id="pf-cap" value={capped} onChange={(ev) => setCapped(ev.target.value)}>
                <option value="capped">Wages up to {rupees(PF_CEILING)} (the usual choice)</option>
                <option value="full">Full wages (voluntary higher PF)</option>
              </NativeSelect>
            </Field>
          </FormGrid>
        </div>
      </form>
      <ResultTable
        caption="PF and ESI for the month"
        headlineLabel="Total deducted from the employee"
        headline={rupees(p.employeeEpf + e.employee)}
        rows={rows}
        footnote={`Rates for wage months from October 2026: PF ceiling ${rupees(PF_CEILING)}, ESI ceiling ${rupees(ESI_WAGE_CEILING)}. Pension (EPS) is always worked out on wages up to the ceiling.`}
      />
    </div>
  );
}
