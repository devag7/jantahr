'use client';
import * as React from 'react';
import { Field, FormGrid } from '@/components/common/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { GRATUITY_CAP, gratuity, rupees } from '@/lib/calculators/payroll-calc';
import { ResultTable, parseRupees, type ResultRow } from './result-table';

/** Gratuity on leaving: the payroll engine's rule, with the labour codes' 50% wage rule and the fixed-term change. */
export function GratuityCalculator() {
  const [basic, setBasic] = React.useState('30,000');
  const [gross, setGross] = React.useState('50,000');
  const [years, setYears] = React.useState('7');
  const [months, setMonths] = React.useState('8');
  const [kind, setKind] = React.useState('permanent');

  const b = parseRupees(basic);
  const g = Math.max(parseRupees(gross), b);
  const service = Math.max(0, Number(years) || 0) + Math.min(11, Math.max(0, Number(months) || 0)) / 12;
  const fixedTerm = kind === 'fixed';
  const res = gratuity(b, g, service, fixedTerm);

  const rows: ResultRow[] = [
    { label: 'Wages for gratuity', value: rupees(res.wages), note: res.topUp > 0 ? `Basic + DA plus ${rupees(res.topUp)}, because allowances are over half of pay` : 'Basic + DA' },
    { label: 'Years counted', value: String(res.years), note: 'More than 6 months in the last year counts as a full year' },
    { label: 'Formula', value: '15 × wages × years ÷ 26' },
    res.eligible
      ? { label: 'Gratuity payable', value: rupees(res.amount), strong: true, note: res.capped ? `Capped at ${rupees(GRATUITY_CAP)}` : undefined }
      : { label: 'Gratuity payable', value: 'Not yet', strong: true, note: fixedTerm ? 'Fixed-term staff qualify after 1 year' : 'Permanent staff qualify after 4 years and 240 days' },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form aria-label="Gratuity calculator" className="rounded-lg border bg-card p-6 sm:p-8" onSubmit={(ev) => ev.preventDefault()}>
        <div className="space-y-5">
          <FormGrid cols={1}>
            <Field label="Last drawn Basic + DA a month (₹)" htmlFor="gr-basic">
              <Input id="gr-basic" inputMode="numeric" value={basic} onChange={(ev) => setBasic(ev.target.value)} />
            </Field>
            <Field label="Gross pay a month (₹)" htmlFor="gr-gross" hint="Basic, DA and every allowance. Used for the 50% wage rule." hintId="gr-gross-hint">
              <Input id="gr-gross" inputMode="numeric" value={gross} onChange={(ev) => setGross(ev.target.value)} aria-describedby="gr-gross-hint" />
            </Field>
          </FormGrid>
          <FormGrid cols={2}>
            <Field label="Years of service" htmlFor="gr-years">
              <Input id="gr-years" inputMode="numeric" value={years} onChange={(ev) => setYears(ev.target.value)} />
            </Field>
            <Field label="And months" htmlFor="gr-months">
              <Input id="gr-months" inputMode="numeric" value={months} onChange={(ev) => setMonths(ev.target.value)} />
            </Field>
          </FormGrid>
          <FormGrid cols={1}>
            <Field label="Employment" htmlFor="gr-kind">
              <NativeSelect id="gr-kind" value={kind} onChange={(ev) => setKind(ev.target.value)}>
                <option value="permanent">Permanent</option>
                <option value="fixed">Fixed-term contract</option>
              </NativeSelect>
            </Field>
          </FormGrid>
        </div>
      </form>
      <ResultTable
        caption="Gratuity on leaving"
        headlineLabel="Gratuity payable"
        headline={res.eligible ? rupees(res.amount) : '₹0'}
        rows={rows}
        footnote={`For employers covered by the Code on Social Security, in force from 21 November 2025. Gratuity is capped at ${rupees(GRATUITY_CAP)}.`}
      />
    </div>
  );
}
