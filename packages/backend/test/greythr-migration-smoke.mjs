// End-to-end check of the greytHR migration against a LOCAL API and auth stub (never the real Supabase project).
// Needs: seeded local DB, API running (API=http://localhost:3013), test/support/gotrue-stub.mjs as SUPABASE_URL.
// Signs up a throw-away company, imports the made-up sample export from src/modules/migration/fixtures twice,
// and checks people, reporting lines, salaries, leave balances, role guards, tenancy and that a re-run changes nothing.
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { signIn, signUp } from './support/supabase-auth.mjs';

const BASE = process.env.API || 'http://localhost:3013';
const AUTH = process.env.SUPABASE_URL || 'http://localhost:9999';
for (const u of [BASE, AUTH]) if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(u)) { console.error(`refusing: ${u} is not local`); process.exit(2); }

const here = dirname(fileURLToPath(import.meta.url));
// a fresh email domain per run, so the script can run again on the same database
const RUN = Date.now().toString(36);
const fixture = (name) => Buffer.from(readFileSync(join(here, '../src/modules/migration/fixtures', name), 'utf8').replaceAll('@nilgiri-demo.test', `@nilgiri-${RUN}.test`)).toString('base64');
const FILES = [
  { kind: 'employees', fileName: 'greythr-employees.csv', contentBase64: fixture('greythr-employees.csv') },
  { kind: 'salary', fileName: 'greythr-salary.csv', contentBase64: fixture('greythr-salary.csv') },
  { kind: 'leave', fileName: 'greythr-leave-balances.csv', contentBase64: fixture('greythr-leave-balances.csv') },
];

let failures = 0, passes = 0;
const ok = (name, cond, extra) => { if (cond) { passes++; console.log(`  ✓ ${name}`); } else { failures++; console.log(`  ✗ ${name}`, extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); } };
async function call(method, path, token, body) {
  const res = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => null) };
}
async function runImport(token, options) {
  const results = [];
  for (const phase of ['employees', 'links']) {
    for (let start = 0, done = false; !done;) {
      const r = await call('POST', '/migration/greythr/import', token, { files: FILES, options, phase, start, size: 4 });
      if (r.status !== 200) throw new Error(`${phase} batch at ${start}: ${r.status} ${JSON.stringify(r.data)}`);
      results.push(...r.data.results.map((x) => ({ ...x, phase })));
      start = r.data.next; done = r.data.done;
    }
  }
  return results;
}

// a brand-new company, as a new customer would have
const email = `owner@nilgiri-${RUN}.test`;
const s = await signUp(email, 'Owner12345');
const prov = await call('POST', '/auth/provision', s.accessToken, { companyName: 'Nilgiri Demo Traders', firstName: 'Owner', lastName: 'Test' });
ok('new company provisioned', prov.status === 201, prov.data);
const A = (await signIn(email, 'Owner12345')).accessToken;

// role guard: only Super Admin and HR Admin
const payroll = (await signIn('payroll@jantahr.com', 'Demo@1234')).accessToken;
const employee = (await signIn('employee@jantahr.com', 'Demo@1234')).accessToken;
ok('Payroll Admin cannot preview', (await call('POST', '/migration/greythr/preview', payroll, { files: FILES })).status === 403);
ok('Employee cannot import', (await call('POST', '/migration/greythr/import', employee, { files: FILES, phase: 'employees', start: 0, size: 5 })).status === 403);
ok('no token -> 401', (await call('POST', '/migration/greythr/preview', null, { files: FILES })).status === 401);
const hrAdmin = (await signIn('hr@jantahr.com', 'Demo@1234')).accessToken;
ok('HR Admin may preview (in their own company)', (await call('POST', '/migration/greythr/preview', hrAdmin, { files: FILES })).status === 200);

// dry-run
const pre = await call('POST', '/migration/greythr/preview', A, { files: FILES });
ok('preview 200', pre.status === 200, pre.data);
const structureId = pre.data?.choices?.salaryStructures?.[0]?.id;
ok('company has a salary structure to pick', !!structureId, pre.data?.choices);
const options = { salaryStructureId: structureId };

// the "fix" step: a column mapping correction and a leave-type override travel through the API
const casual = pre.data?.choices?.leaveTypes?.find((t) => t.name === 'Casual Leave')?.id;
const fixedFiles = FILES.map((f) => (f.kind === 'employees' ? { ...f, mapping: { phone: '', location: '' } } : f));
const fixed = await call('POST', '/migration/greythr/preview', A, { files: fixedFiles, options: { ...options, leaveTypeMap: { CL: '', SL: casual } } });
ok('mapping override: mobile and location columns dropped', fixed.data?.files?.[0]?.mapping?.phone === undefined && fixed.data.files[0].unmapped.includes('Mobile') && fixed.data.employees.every((e) => !/taken from location/.test(e.issues.map((i) => i.message).join())), fixed.data?.files?.[0]?.mapping);
ok('leave override: CL ignored, SL sent to Casual Leave', fixed.data?.summary?.leaveBalances === 18 && fixed.data.employees.find((e) => e.employeeCode === 'NDT003')?.leave.some((l) => l.leaveType === 'Casual Leave' && l.balance === 8), fixed.data?.employees?.find((e) => e.employeeCode === 'NDT003')?.leave);
const dry = await call('POST', '/migration/greythr/preview', A, { files: FILES, options });
const errs = [...(dry.data?.global ?? []), ...(dry.data?.employees ?? []).flatMap((e) => e.issues)].filter((i) => i.level === 'error');
ok('dry-run: no errors on the sample', errs.length === 0, errs);
ok('dry-run: 9 to create, 1 left skipped, 8 managers, 9 salaries, 27 balances', JSON.stringify(dry.data?.summary).includes('"create":9') && dry.data.summary.skipLeft === 1 && dry.data.summary.managers === 8 && dry.data.summary.salaries === 9 && dry.data.summary.leaveBalances === 27, dry.data?.summary);
ok('dry-run answer carries no PAN or bank numbers', !JSON.stringify(dry.data).includes('ABCPR1234K') && !JSON.stringify(dry.data).includes('50100234567891'));
ok('dry-run wrote nothing', (await call('GET', '/employees?limit=100', A)).data?.total === 1);

// import
const first = await runImport(A, options);
const failed = first.filter((r) => r.status === 'failed');
ok('import: no failed rows', failed.length === 0, failed);
ok('import: 9 created', first.filter((r) => r.status === 'created').length === 9, first.map((r) => `${r.phase}:${r.employeeCode}:${r.status}`));
const list = (await call('GET', '/employees?limit=100', A)).data;
ok('10 people in the company (owner + 9)', list?.total === 10, list?.total);
const by = Object.fromEntries((list?.items ?? []).map((e) => [e.employeeCode, e]));
ok('resigned person not imported', !by.NDT009);
ok('reporting lines: NDT004 -> NDT002, NDT005 -> NDT006, NDT008 -> NDT001', by.NDT004?.reportingManager?.employeeCode === 'NDT002' && by.NDT005?.reportingManager?.employeeCode === 'NDT006' && by.NDT008?.reportingManager?.employeeCode === 'NDT001', [by.NDT004?.reportingManager, by.NDT005?.reportingManager, by.NDT008?.reportingManager]);
ok('departments and designations created', by.NDT007?.department?.name === 'Finance' && by.NDT007?.designation?.name === 'Accountant');
ok('PAN readable by the admin (decrypted), PT state from location', by.NDT003?.panNumber === 'CDEPN3456M' && by.NDT003?.professionalTaxState === 'Karnataka' && by.NDT010?.professionalTaxState === 'Delhi', [by.NDT003?.panNumber, by.NDT003?.professionalTaxState]);
ok('managers got the Manager role', by.NDT002?.user?.role === 'MANAGER' && by.NDT006?.user?.role === 'MANAGER' && by.NDT003?.user?.role === 'EMPLOYEE', [by.NDT002?.user, by.NDT003?.user]);
const assignments = (await call('GET', '/payroll/assignments', A)).data ?? [];
const priyaSal = assignments.filter((a) => a.employee?.employeeCode === 'NDT003');
ok('salary assigned from 01-Apr-2026 with the old regime', priyaSal.length === 1 && Number(priyaSal[0].base) === 1200000 && priyaSal[0].fromDate.startsWith('2026-04-01') && priyaSal[0].taxRegime === 'OLD', priyaSal);
const bal = (await call('GET', `/leave/balance?employeeId=${by.NDT003?.id}`, A)).data ?? [];
const avail = (name) => bal.find((b) => b.leaveType === name)?.available;
ok('opening balances: PL 12.5, CL 3, SL 8', avail('Privilege Leave') === 12.5 && avail('Casual Leave') === 3 && avail('Sick Leave') === 8, bal);

// later, something happens to a balance in JantaHR (here an HR adjustment of one day of Casual Leave)
const casualAdj = await call('POST', '/leave/allocations', A, { employeeId: by.NDT003?.id, leaveTypeId: casual, days: 1, fromDate: `${new Date().getFullYear()}-01-01`, toDate: `${new Date().getFullYear()}-12-31`, reason: 'adjustment after import' });
ok('HR adjusts a balance after the import', casualAdj.status === 201, casualAdj.data);
// and HR edits a person after the import: a new mobile and a new manager for NDT004
const edit = await call('PATCH', `/employees/${by.NDT004?.id}`, A, { phone: '9000000004', reportingManagerId: by.NDT001?.id });
ok('HR edits NDT004 after the import', edit.status === 200, edit.data);

// re-run: nothing new, and the later adjustment survives
const second = await runImport(A, options);
ok('re-run: nothing created, nothing failed, nobody re-written', second.filter((r) => r.phase === 'employees').every((r) => r.status === 'unchanged') && second.every((r) => r.status !== 'failed'), second.filter((r) => r.status !== 'unchanged' && r.status !== 'linked'));
const ndt4 = (await call('GET', `/employees/${by.NDT004?.id}`, A)).data;
ok("re-run: HR's later edits survive (mobile, manager)", ndt4?.phone === '9000000004' && ndt4?.reportingManager?.employeeCode === 'NDT001', [ndt4?.phone, ndt4?.reportingManager]);
ok('re-run: still 10 people', (await call('GET', '/employees?limit=100', A)).data?.total === 10);
ok('re-run: still one salary assignment each', ((await call('GET', '/payroll/assignments', A)).data ?? []).length === assignments.length);
const bal2 = (await call('GET', `/leave/balance?employeeId=${by.NDT003?.id}`, A)).data ?? [];
const avail2 = (name) => bal2.find((b) => b.leaveType === name)?.available;
ok('re-run: PL and SL unchanged, the later Casual Leave adjustment kept (3 + 1)', avail2('Privilege Leave') === 12.5 && avail2('Sick Leave') === 8 && avail2('Casual Leave') === 4, bal2);
const links2 = second.filter((r) => r.phase === 'links');
ok('re-run: links phase changes nothing; NDT003 Casual Leave says to adjust by hand', links2.filter((r) => r.employeeCode !== 'NDT003').every((r) => r.messages.length === 0) && links2.find((r) => r.employeeCode === 'NDT003')?.messages.join() .includes('adjust it by hand'), links2);

// tenancy: another company's preview reveals nothing about these people; creating them fails row by row
const admin = (await signIn('admin@jantahr.com', 'Admin@123')).accessToken;
const other = await call('POST', '/migration/greythr/preview', admin, { files: [FILES[0]] });
ok('another company: preview does not say these emails are in use', other.status === 200 && !JSON.stringify(other.data).includes('another'), other.data?.summary);
const otherRun = await call('POST', '/migration/greythr/import', admin, { files: [FILES[0]], phase: 'employees', start: 0, size: 9 });
ok('another company: creating these people fails for every row', otherRun.status === 200 && otherRun.data.results.length === 9 && otherRun.data.results.every((r) => r.status === 'failed'), otherRun.data?.results?.map((r) => r.status));

// the workspace owner is EMP001; a file whose EMP001 is someone else must not touch the owner
const ownerRow = 'Employee Number,Employee Name,Joined On,Email,Gender,PAN\nEMP001,Someone Else,01-Apr-2019,someone.else@' + `nilgiri-${RUN}.test,Female,ZZZPZ9999Z\n`;
const clash = await call('POST', '/migration/greythr/preview', A, { files: [{ kind: 'employees', fileName: 'clash.csv', contentBase64: Buffer.from(ownerRow).toString('base64') }] });
ok('a file whose EMP001 is someone else is blocked, not an update of the owner', clash.data?.summary?.update === 0 && clash.data.employees[0].blocked === true, clash.data?.employees?.[0]?.issues);

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
