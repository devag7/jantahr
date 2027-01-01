'use client';
import * as React from 'react';
import Link from 'next/link';
import { Field, FormGrid } from '@/components/common/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { ESI_WAGE_CEILING, PT_OPTIONS, codeWages, esi, pf, professionalTaxYear, rupees } from '@/lib/calculators/payroll-calc';
import { rupeesInWords } from '@/lib/calculators/amount-in-words';
import { parseRupees } from './result-table';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * A one-employee salary slip in the usual Indian format, built in the browser and printed or saved as PDF. PF, ESI and
 * professional tax use the same rules as the public calculators; nothing typed here leaves the page.
 */
export function SalarySlipMaker() {
  const now = new Date();
  const [company, setCompany] = React.useState('Your Company Pvt Ltd');
  const [address, setAddress] = React.useState('Bengaluru, Karnataka');
  const [employee, setEmployee] = React.useState('Asha Kumar');
  const [empId, setEmpId] = React.useState('EMP001');
  const [designation, setDesignation] = React.useState('Operations Executive');
  const [pan, setPan] = React.useState('');
  const [uan, setUan] = React.useState('');
  const [month, setMonth] = React.useState(String(now.getMonth()));
  const [year, setYear] = React.useState(String(now.getFullYear()));
  const [totalDays, setTotalDays] = React.useState('30');
  const [paidDays, setPaidDays] = React.useState('30');
  const [basic, setBasic] = React.useState('20,000');
  const [hra, setHra] = React.useState('8,000');
  const [special, setSpecial] = React.useState('7,000');
  const [state, setState] = React.useState('Karnataka');
  const [pfOn, setPfOn] = React.useState('yes');
  const [tds, setTds] = React.useState('0');

  const td = Math.max(1, Number(totalDays) || 30);
  const pd = Math.min(td, Math.max(0, Number(paidDays) || 0));
  const factor = pd / td;
  const earned = (v: string) => Math.round(parseRupees(v) * factor);
  const eBasic = earned(basic);
  const eHra = earned(hra);
  const eSpecial = earned(special);
  const gross = eBasic + eHra + eSpecial;
  const wages = codeWages(eBasic, gross).wages;
  const p = pfOn === 'yes' ? pf(wages).employeeEpf : 0;
  const e = esi(gross).employee;
  const pt = professionalTaxYear(state, gross).monthly;
  const tax = parseRupees(tds);
  const deductions = p + e + pt + tax;
  const net = Math.max(0, gross - deductions);

  const earnings: [string, number][] = [['Basic', eBasic], ['House rent allowance', eHra], ['Special allowance', eSpecial]];
  const cuts: [string, number][] = [['Provident fund', p], ...(e ? [['ESI', e] as [string, number]] : []), ['Professional tax', pt], ['Income tax (TDS)', tax]];
  const rows = Math.max(earnings.length, cuts.length);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <style>{'@media print { body * { visibility: hidden !important; } #salary-slip, #salary-slip * { visibility: visible !important; } #salary-slip { position: absolute; left: 0; top: 0; width: 100%; border: 0; } }'}</style>
      <form aria-label="Salary slip details" className="rounded-lg border bg-card p-6 sm:p-8" onSubmit={(ev) => ev.preventDefault()}>
        <div className="space-y-5">
          <FormGrid cols={1}>
            <Field label="Company name" htmlFor="ss-company"><Input id="ss-company" value={company} onChange={(ev) => setCompany(ev.target.value)} /></Field>
            <Field label="Company address" htmlFor="ss-address"><Input id="ss-address" value={address} onChange={(ev) => setAddress(ev.target.value)} /></Field>
          </FormGrid>
          <FormGrid cols={2}>
            <Field label="Employee name" htmlFor="ss-emp"><Input id="ss-emp" value={employee} onChange={(ev) => setEmployee(ev.target.value)} /></Field>
            <Field label="Employee ID" htmlFor="ss-id"><Input id="ss-id" value={empId} onChange={(ev) => setEmpId(ev.target.value)} /></Field>
            <Field label="Designation" htmlFor="ss-des"><Input id="ss-des" value={designation} onChange={(ev) => setDesignation(ev.target.value)} /></Field>
            <Field label="PAN (optional)" htmlFor="ss-pan"><Input id="ss-pan" autoComplete="off" value={pan} onChange={(ev) => setPan(ev.target.value.toUpperCase())} /></Field>
            <Field label="UAN (optional)" htmlFor="ss-uan"><Input id="ss-uan" inputMode="numeric" autoComplete="off" value={uan} onChange={(ev) => setUan(ev.target.value)} /></Field>
            <Field label="Month" htmlFor="ss-month">
              <NativeSelect id="ss-month" value={month} onChange={(ev) => setMonth(ev.target.value)}>
                {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Year" htmlFor="ss-year"><Input id="ss-year" inputMode="numeric" value={year} onChange={(ev) => setYear(ev.target.value)} /></Field>
            <Field label="State (professional tax)" htmlFor="ss-state">
              <NativeSelect id="ss-state" value={state} onChange={(ev) => setState(ev.target.value)}>
                {PT_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Days in month" htmlFor="ss-td"><Input id="ss-td" inputMode="numeric" value={totalDays} onChange={(ev) => setTotalDays(ev.target.value)} /></Field>
            <Field label="Paid days" htmlFor="ss-pd"><Input id="ss-pd" inputMode="numeric" value={paidDays} onChange={(ev) => setPaidDays(ev.target.value)} /></Field>
            <Field label="Basic + DA a month (₹)" htmlFor="ss-basic"><Input id="ss-basic" inputMode="numeric" value={basic} onChange={(ev) => setBasic(ev.target.value)} /></Field>
            <Field label="HRA a month (₹)" htmlFor="ss-hra"><Input id="ss-hra" inputMode="numeric" value={hra} onChange={(ev) => setHra(ev.target.value)} /></Field>
            <Field label="Special allowance (₹)" htmlFor="ss-special"><Input id="ss-special" inputMode="numeric" value={special} onChange={(ev) => setSpecial(ev.target.value)} /></Field>
            <Field label="Income tax (TDS) this month (₹)" htmlFor="ss-tds"><Input id="ss-tds" inputMode="numeric" value={tds} onChange={(ev) => setTds(ev.target.value)} /></Field>
            <Field label="Deduct PF" htmlFor="ss-pf">
              <NativeSelect id="ss-pf" value={pfOn} onChange={(ev) => setPfOn(ev.target.value)}>
                <option value="yes">Yes, 12%</option>
                <option value="no">No</option>
              </NativeSelect>
            </Field>
          </FormGrid>
        </div>
      </form>

      <div>
        <div id="salary-slip" className="rounded-lg border bg-background p-6 text-body sm:p-8">
          <div className="border-b pb-4 text-center">
            <p className="text-title font-semibold">{company}</p>
            <p className="text-caption text-secondary-foreground">{address}</p>
            <p className="mt-2 font-semibold">Salary slip for {MONTHS[Number(month)]} {year}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 border-b py-4 text-caption">
            <div className="flex justify-between gap-2"><dt className="text-secondary-foreground">Employee</dt><dd>{employee}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-secondary-foreground">Employee ID</dt><dd>{empId}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-secondary-foreground">Designation</dt><dd>{designation}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-secondary-foreground">Paid days</dt><dd className="tabular-nums">{pd} of {td}</dd></div>
            {pan.trim() && <div className="flex justify-between gap-2"><dt className="text-secondary-foreground">PAN</dt><dd>{pan.trim()}</dd></div>}
            {uan.trim() && <div className="flex justify-between gap-2"><dt className="text-secondary-foreground">UAN</dt><dd className="tabular-nums">{uan.trim()}</dd></div>}
          </dl>
          <table className="mt-4 w-full text-caption">
            <caption className="sr-only">Earnings and deductions</caption>
            <thead>
              <tr className="border-b text-left">
                <th scope="col" className="py-2 font-semibold">Earnings</th><th scope="col" className="py-2 text-right font-semibold">Amount</th>
                <th scope="col" className="py-2 pl-6 font-semibold">Deductions</th><th scope="col" className="py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rows }, (_, i) => (
                <tr key={i} className="border-b">
                  <td className="py-2">{earnings[i]?.[0] ?? ''}</td><td className="py-2 text-right tabular-nums">{earnings[i] ? rupees(earnings[i][1]) : ''}</td>
                  <td className="py-2 pl-6">{cuts[i]?.[0] ?? ''}</td><td className="py-2 text-right tabular-nums">{cuts[i] ? rupees(cuts[i][1]) : ''}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="py-2">Gross earnings</td><td className="py-2 text-right tabular-nums">{rupees(gross)}</td>
                <td className="py-2 pl-6">Total deductions</td><td className="py-2 text-right tabular-nums">{rupees(deductions)}</td>
              </tr>
            </tbody>
          </table>
          <div className="mt-4 rounded-md bg-card p-4">
            <p className="flex justify-between font-semibold"><span>Net pay</span><span className="tabular-nums">{rupees(net)}</span></p>
            <p className="mt-1 text-caption text-secondary-foreground">{rupeesInWords(net)}</p>
          </div>
          <p className="mt-4 text-fine text-muted-foreground">This is a computer-generated slip and needs no signature.</p>
          {/* the slip is printed and passed on: like JantaHR's own payslip PDF, it says what made it */}
          <p className="mt-1 text-fine text-muted-foreground">Made with JantaHR&apos;s free salary slip maker · <a href="https://jantahr.devshipit.com/salary-slip-format?utm_source=payslip&amp;utm_medium=slip-maker">jantahr.devshipit.com</a></p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => window.print()} className="rounded-full bg-primary px-5 py-2.5 text-body font-semibold text-primary-foreground">Download PDF or print</button>
          <p className="text-caption text-secondary-foreground">{e ? `ESI applies because gross pay is ${rupees(ESI_WAGE_CEILING)} or less.` : 'Nothing you type is sent anywhere.'}</p>
        </div>
        <p className="mt-4 text-caption text-secondary-foreground">Making slips for the whole team every month? <Link href="/signup" className="font-semibold text-primary underline underline-offset-2">JantaHR runs payroll and puts every employee's payslip in their app</Link>, with PF, ESI, PT and TDS worked out.</p>
      </div>
    </div>
  );
}
