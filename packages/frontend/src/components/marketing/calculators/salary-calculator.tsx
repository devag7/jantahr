'use client';
import * as React from 'react';
import { Field, FormGrid } from '@/components/common/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { PF_CEILING, PT_OPTIONS, inHand, rupees, type TaxRegime } from '@/lib/calculators/payroll-calc';
import { ResultTable, parseRupees, type ResultRow } from './result-table';

/** CTC to take-home pay: gross after the employer's costs, then PF, ESI, professional tax and income tax. */
export function SalaryCalculator() {
  const [ctc, setCtc] = React.useState('12,00,000');
  const [state, setState] = React.useState('Karnataka');
  const [regime, setRegime] = React.useState<TaxRegime>('NEW');
  const [basicShare, setBasicShare] = React.useState('0.5');
  const [capped, setCapped] = React.useState('capped');
  const [gratuity, setGratuity] = React.useState('no');
  const [other80C, setOther80C] = React.useState('0');

  const s = inHand({
    ctc: parseRupees(ctc), basicShare: Number(basicShare), pfCapped: capped === 'capped', gratuityInCtc: gratuity === 'yes',
    state, regime, other80C: parseRupees(other80C),
  });

  const rows: ResultRow[] = [
    { label: 'Gross pay', value: rupees(s.grossMonthly), note: `Basic + DA ${rupees(s.basicMonthly)}; the rest is allowances`, strong: true },
    { label: 'Employee PF', value: `− ${rupees(s.employeePfMonthly)}` },
    ...(s.employeeEsiMonthly ? [{ label: 'Employee ESI', value: `− ${rupees(s.employeeEsiMonthly)}` }] : []),
    { label: 'Professional tax', value: `− ${rupees(s.ptMonthly)}`, note: s.ptMonthly ? 'A higher amount is taken in February in some states' : undefined },
    { label: 'Income tax (TDS)', value: `− ${rupees(s.taxMonthly)}`, note: `${rupees(s.taxAnnual)} for the year, ${regime === 'NEW' ? 'new' : 'old'} regime` },
    { label: 'Take-home a month', value: rupees(s.inHandMonthly), strong: true },
    { label: 'In your CTC but not in your pay', value: rupees(s.employerPfMonthly + s.employerEsiMonthly + s.gratuityMonthly), note: ['Employer PF', s.employerEsiMonthly ? 'employer ESI' : '', s.gratuityMonthly ? 'gratuity' : ''].filter(Boolean).join(', ') },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form aria-label="Salary calculator" className="rounded-lg border bg-card p-6 sm:p-8" onSubmit={(ev) => ev.preventDefault()}>
        <div className="space-y-5">
          <FormGrid cols={1}>
            <Field label="CTC a year (₹)" htmlFor="sal-ctc">
              <Input id="sal-ctc" inputMode="numeric" value={ctc} onChange={(ev) => setCtc(ev.target.value)} />
            </Field>
          </FormGrid>
          <FormGrid cols={2}>
            <Field label="Work state" htmlFor="sal-state" hint="Sets professional tax." hintId="sal-state-hint">
              <NativeSelect id="sal-state" value={state} onChange={(ev) => setState(ev.target.value)} aria-describedby="sal-state-hint">
                {PT_OPTIONS.map((o) => <option key={o} value={o}>{o === 'Maharashtra' ? 'Maharashtra (men)' : o}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Tax regime" htmlFor="sal-regime">
              <NativeSelect id="sal-regime" value={regime} onChange={(ev) => setRegime(ev.target.value as TaxRegime)}>
                <option value="NEW">New regime</option>
                <option value="OLD">Old regime</option>
              </NativeSelect>
            </Field>
            <Field label="Basic + DA share of gross" htmlFor="sal-basic">
              <NativeSelect id="sal-basic" value={basicShare} onChange={(ev) => setBasicShare(ev.target.value)}>
                <option value="0.4">40%</option>
                <option value="0.5">50% (labour codes minimum for PF)</option>
                <option value="0.6">60%</option>
              </NativeSelect>
            </Field>
            <Field label="PF is paid on" htmlFor="sal-pf">
              <NativeSelect id="sal-pf" value={capped} onChange={(ev) => setCapped(ev.target.value)}>
                <option value="capped">Wages up to {rupees(PF_CEILING)}</option>
                <option value="full">Full wages</option>
              </NativeSelect>
            </Field>
            <Field label="CTC includes gratuity" htmlFor="sal-gratuity">
              <NativeSelect id="sal-gratuity" value={gratuity} onChange={(ev) => setGratuity(ev.target.value)}>
                <option value="no">No</option>
                <option value="yes">Yes (4.81% of basic)</option>
              </NativeSelect>
            </Field>
            {regime === 'OLD' && (
              <Field label="80C investments besides PF (₹ a year)" htmlFor="sal-80c" hint="PF already counts; the limit for both is ₹1,50,000." hintId="sal-80c-hint">
                <Input id="sal-80c" inputMode="numeric" value={other80C} onChange={(ev) => setOther80C(ev.target.value)} aria-describedby="sal-80c-hint" />
              </Field>
            )}
          </FormGrid>
        </div>
      </form>
      <ResultTable
        caption="Monthly take-home pay"
        headlineLabel="Take-home pay a month"
        headline={rupees(s.inHandMonthly)}
        rows={rows}
        footnote={`${rupees(s.inHandAnnual)} a year. Assumes an employee under 60 with no other income${regime === 'OLD' ? ', and no HRA exemption or other deductions' : ''}. Bonuses, variable pay and reimbursements change the figure.`}
      />
    </div>
  );
}
