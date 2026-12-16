'use client';
import * as React from 'react';
import { Field, FormGrid } from '@/components/common/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { HRA_METROS_FROM_2026, hraExemption, rupees } from '@/lib/calculators/payroll-calc';
import { ResultTable, parseRupees, type ResultRow } from './result-table';

const OTHER_CITY = 'Any other city';

/** HRA exemption for a year under the old tax regime: the three limits of the rule and the one that applies. */
export function HraCalculator() {
  const [basic, setBasic] = React.useState('40,000');
  const [hra, setHra] = React.useState('20,000');
  const [rent, setRent] = React.useState('18,000');
  const [city, setCity] = React.useState('Bengaluru');

  const metro = city !== OTHER_CITY;
  const r = hraExemption(parseRupees(hra) * 12, parseRupees(basic) * 12, parseRupees(rent) * 12, metro);
  const least = Math.min(r.limits.received, r.limits.rentOverTenPercent, r.limits.salaryShare);
  const mark = (v: number) => (r.exempt > 0 && v === least ? 'The lowest, so this is the exemption' : undefined);

  const rows: ResultRow[] = [
    { label: 'HRA received in the year', value: rupees(r.limits.received), note: mark(r.limits.received) },
    { label: 'Rent paid minus 10% of basic + DA', value: rupees(r.limits.rentOverTenPercent), note: mark(r.limits.rentOverTenPercent) },
    { label: `${metro ? '50%' : '40%'} of basic + DA (${metro ? 'metro' : 'other city'})`, value: rupees(r.limits.salaryShare), note: mark(r.limits.salaryShare) },
    { label: 'Exempt HRA a month', value: rupees(r.exempt / 12), strong: true },
    { label: 'Taxable HRA in the year', value: rupees(r.taxable), strong: true },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form aria-label="HRA calculator" className="rounded-lg border bg-card p-6 sm:p-8" onSubmit={(ev) => ev.preventDefault()}>
        <div className="space-y-5">
          <FormGrid cols={1}>
            <Field label="Basic + DA a month (₹)" htmlFor="hra-basic">
              <Input id="hra-basic" inputMode="numeric" value={basic} onChange={(ev) => setBasic(ev.target.value)} />
            </Field>
            <Field label="HRA received a month (₹)" htmlFor="hra-received">
              <Input id="hra-received" inputMode="numeric" value={hra} onChange={(ev) => setHra(ev.target.value)} />
            </Field>
            <Field label="Rent paid a month (₹)" htmlFor="hra-rent">
              <Input id="hra-rent" inputMode="numeric" value={rent} onChange={(ev) => setRent(ev.target.value)} />
            </Field>
            <Field label="City you live in" htmlFor="hra-city" hint="The eight cities listed count as metros from tax year 2026-27." hintId="hra-city-hint">
              <NativeSelect id="hra-city" value={city} onChange={(ev) => setCity(ev.target.value)} aria-describedby="hra-city-hint">
                {HRA_METROS_FROM_2026.map((c) => <option key={c} value={c}>{c}</option>)}
                <option value={OTHER_CITY}>{OTHER_CITY}</option>
              </NativeSelect>
            </Field>
          </FormGrid>
        </div>
      </form>
      <ResultTable
        caption="HRA exemption for the year"
        headlineLabel="Exempt HRA in the year"
        headline={rupees(r.exempt)}
        rows={rows}
        footnote="Old tax regime only: the new regime gives no HRA exemption. Assumes the same pay and rent every month of the year."
      />
    </div>
  );
}
