'use client';
import * as React from 'react';
import { Field, FormGrid } from '@/components/common/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { fullAndFinal, rupees } from '@/lib/calculators/payroll-calc';
import { ResultTable, parseRupees, type ResultRow } from './result-table';

/** Full and final settlement on exit: the same rules as JantaHR's F&F screen (separation.service.ts). */
export function FnfCalculator() {
  const [basic, setBasic] = React.useState('25,000');
  const [gross, setGross] = React.useState('45,000');
  const [unpaid, setUnpaid] = React.useState('12');
  const [monthDays, setMonthDays] = React.useState('31');
  const [leave, setLeave] = React.useState('10');
  const [years, setYears] = React.useState('5');
  const [months, setMonths] = React.useState('3');
  const [kind, setKind] = React.useState('permanent');
  const [shortfall, setShortfall] = React.useState('0');
  const [dues, setDues] = React.useState('0');
  const [recoveries, setRecoveries] = React.useState('0');

  const b = parseRupees(basic);
  const g = Math.max(parseRupees(gross), b);
  const service = Math.max(0, Number(years) || 0) + Math.min(11, Math.max(0, Number(months) || 0)) / 12;
  const res = fullAndFinal({
    basicDa: b, gross: g, unpaidDays: Number(unpaid) || 0, daysInMonth: Number(monthDays) || 30,
    encashableLeaveDays: Number(leave) || 0, yearsOfService: service, fixedTerm: kind === 'fixed',
    noticeShortfallDays: Number(shortfall) || 0, otherDues: parseRupees(dues), otherRecoveries: parseRupees(recoveries),
  });

  const rows: ResultRow[] = [
    { label: 'Salary for days worked', value: rupees(res.unpaidSalary), note: 'Gross pay for the unpaid days, before PF, ESI, PT and TDS' },
    { label: 'Leave encashment', value: rupees(res.leaveEncashment), note: `${Number(leave) || 0} days × wages ÷ 30` },
    { label: 'Gratuity', value: res.gratuity.eligible ? rupees(res.gratuity.amount) : '₹0', note: res.gratuity.eligible ? `${res.gratuity.years} years counted` : kind === 'fixed' ? 'Fixed-term staff qualify after 1 year' : 'Permanent staff qualify after 4 years and 240 days' },
    ...(res.otherDues ? [{ label: 'Bonus and other dues', value: rupees(res.otherDues) }] : []),
    ...(res.noticeRecovery ? [{ label: 'Notice pay recovery', value: `−${rupees(res.noticeRecovery)}`, note: `${Number(shortfall) || 0} days × gross ÷ 30` }] : []),
    ...(res.otherRecoveries ? [{ label: 'Loans and other recoveries', value: `−${rupees(res.otherRecoveries)}` }] : []),
    { label: 'Net full and final', value: rupees(res.net), strong: true, note: res.net < 0 ? 'The employee owes this to the company' : undefined },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form aria-label="Full and final settlement calculator" className="rounded-lg border bg-card p-6 sm:p-8" onSubmit={(ev) => ev.preventDefault()}>
        <div className="space-y-5">
          <FormGrid cols={2}>
            <Field label="Basic + DA a month (₹)" htmlFor="fnf-basic">
              <Input id="fnf-basic" inputMode="numeric" value={basic} onChange={(ev) => setBasic(ev.target.value)} />
            </Field>
            <Field label="Gross pay a month (₹)" htmlFor="fnf-gross">
              <Input id="fnf-gross" inputMode="numeric" value={gross} onChange={(ev) => setGross(ev.target.value)} />
            </Field>
          </FormGrid>
          <FormGrid cols={2}>
            <Field label="Unpaid days worked" htmlFor="fnf-unpaid" hint="Days in the last month not yet paid" hintId="fnf-unpaid-hint">
              <Input id="fnf-unpaid" inputMode="numeric" value={unpaid} onChange={(ev) => setUnpaid(ev.target.value)} aria-describedby="fnf-unpaid-hint" />
            </Field>
            <Field label="Days in that month" htmlFor="fnf-month">
              <Input id="fnf-month" inputMode="numeric" value={monthDays} onChange={(ev) => setMonthDays(ev.target.value)} />
            </Field>
          </FormGrid>
          <FormGrid cols={1}>
            <Field label="Encashable leave balance (days)" htmlFor="fnf-leave">
              <Input id="fnf-leave" inputMode="numeric" value={leave} onChange={(ev) => setLeave(ev.target.value)} />
            </Field>
          </FormGrid>
          <FormGrid cols={2}>
            <Field label="Years of service" htmlFor="fnf-years">
              <Input id="fnf-years" inputMode="numeric" value={years} onChange={(ev) => setYears(ev.target.value)} />
            </Field>
            <Field label="And months" htmlFor="fnf-months">
              <Input id="fnf-months" inputMode="numeric" value={months} onChange={(ev) => setMonths(ev.target.value)} />
            </Field>
          </FormGrid>
          <FormGrid cols={2}>
            <Field label="Employment" htmlFor="fnf-kind">
              <NativeSelect id="fnf-kind" value={kind} onChange={(ev) => setKind(ev.target.value)}>
                <option value="permanent">Permanent</option>
                <option value="fixed">Fixed-term contract</option>
              </NativeSelect>
            </Field>
            <Field label="Notice days not served" htmlFor="fnf-short">
              <Input id="fnf-short" inputMode="numeric" value={shortfall} onChange={(ev) => setShortfall(ev.target.value)} />
            </Field>
          </FormGrid>
          <FormGrid cols={2}>
            <Field label="Bonus and other dues (₹)" htmlFor="fnf-dues">
              <Input id="fnf-dues" inputMode="numeric" value={dues} onChange={(ev) => setDues(ev.target.value)} />
            </Field>
            <Field label="Loans and other recoveries (₹)" htmlFor="fnf-rec">
              <Input id="fnf-rec" inputMode="numeric" value={recoveries} onChange={(ev) => setRecoveries(ev.target.value)} />
            </Field>
          </FormGrid>
        </div>
      </form>
      <ResultTable
        caption="Full and final settlement"
        headlineLabel="Net full and final"
        headline={rupees(res.net)}
        rows={rows}
        footnote="Leave encashment and gratuity use wages of Basic + DA, topped up to half of pay under the labour codes. Final wages are due within 2 working days of the last working day; gratuity within 30 days."
      />
    </div>
  );
}
