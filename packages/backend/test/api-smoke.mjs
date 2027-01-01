// End-to-end API smoke test. Requires: seeded DB + API running (API=http://localhost:3002 node test/api-smoke.mjs)
// and the Supabase Auth the API uses (SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY; defaults to test/support/gotrue-stub.mjs).
// Creates throw-away records (a test employee, a second tenant); re-seed for a clean slate.
import { enrollTotp, refresh, signIn, signUp, verifyTotp } from './support/supabase-auth.mjs';
const BASE = process.env.API || 'http://localhost:3010';
let failures = 0, passes = 0;

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, {
    method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json().catch(() => null) : await res.text();
  return { status: res.status, data, ct };
}
const ok = (name, cond, extra) => { if (cond) passes++; else { failures++; console.log(`  ✗ ${name}`, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };
// Supabase session plus the JantaHR profile, like the web app holds after sign-in
const login = async (email, pw) => { const s = await signIn(email, pw); return s.accessToken ? { ...s, user: (await call('GET', '/auth/me', s.accessToken)).data } : s; };

const admin = (await login('admin@jantahr.com', 'Admin@123'));
ok('admin login returns tokens', !!admin.accessToken && !!admin.refreshToken, admin);
const A = admin.accessToken;
const hr = (await login('hr@jantahr.com', 'Demo@1234')).accessToken;
const pay = (await login('payroll@jantahr.com', 'Demo@1234')).accessToken;
const mgr = (await login('manager@jantahr.com', 'Demo@1234')).accessToken;
const emp = (await login('employee@jantahr.com', 'Demo@1234')).accessToken;
const aud = (await login('auditor@jantahr.com', 'Demo@1234')).accessToken;

// ---- dates: relative to today in India, matching the seed (which pays the last 6 completed months) ----
const PAID_MONTHS = 6;
const istNow = new Date(Date.now() + 5.5 * 3600e3);
const cur = { y: istNow.getUTCFullYear(), m: istNow.getUTCMonth() + 1 };
const addMonths = ({ y, m }, n) => { const t = y * 12 + m - 1 + n; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; };
const last = addMonths(cur, -1); // latest paid month
const fyOf = ({ y, m }) => (m >= 4 ? y : y - 1);
const iso = (d) => d.toISOString().slice(0, 10);
const day = ({ y, m }, d) => iso(new Date(Date.UTC(y, m - 1, d)));
const today = iso(istNow);
const plusDays = (isoDate, n) => iso(new Date(Date.parse(`${isoDate}T00:00:00Z`) + n * 86400e3));
// EPF wage ceiling: ₹15,000, ₹25,000 from 17-Sep-2026 (September 2026 pro-rated: 16 days + 14 days)
const pfCeiling = ({ y, m }) => (y * 12 + m < 2026 * 12 + 9 ? 15000 : y === 2026 && m === 9 ? 19667 : 25000);
const holidays = new Set();
for (const y of [cur.y, cur.y + 1]) for (const h of (await call('GET', `/holidays/calendar?year=${y}`, emp)).data || []) holidays.add(h.date);
const working = (d) => ![0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()) && !holidays.has(d);
/** Mondays (from the start of `from`) whose Mon–Fri and following Monday are all working days: clean weeks for leave maths. */
const cleanWeeks = (from) => { const out = []; for (let d = day(from, 1); out.length < 6; d = plusDays(d, 1)) if (new Date(`${d}T00:00:00Z`).getUTCDay() === 1 && [0, 1, 2, 3, 4, 7].every((i) => working(plusDays(d, i)))) out.push(d); return out; };
const wk = cleanWeeks(addMonths(cur, 2)); // future, never payroll-locked
const nextWk = cleanWeeks(addMonths(cur, 1));
// leave years are calendar years: when those dates reach into next year, open it first (HR does this each December)
if ([...wk, ...nextWk].some((d) => Number(d.slice(0, 4)) > cur.y)) ok('leave rollover into next year', (await call('POST', `/leave/rollover/${cur.y + 1}`, A)).status === 201);
ok('all role logins work', [hr, pay, mgr, emp, aud].every(Boolean));

// ---- auth (Supabase Auth signs in; the API verifies its tokens) ----
ok('bad password refused by Supabase', (await signIn('admin@jantahr.com', 'nope1234')).status === 400);
ok('no token -> 401', (await call('GET', '/employees')).status === 401);
const spec = await call('GET', '/openapi.json');
const specOps = Object.values(spec.data?.paths ?? {}).flatMap((item) => Object.values(item));
ok('openapi.json is public, OpenAPI 3.0, with a unique operationId and a description on every operation',
  spec.status === 200 && /^3\.0\./.test(spec.data?.openapi) && specOps.length > 150 && new Set(specOps.map((o) => o.operationId)).size === specOps.length && specOps.every((o) => o.description && o.responses),
  { status: spec.status, operations: specOps.length });
ok('openapi.json lists a real route and hides scheduler hooks', !!spec.data?.paths?.['/leave/applications']?.post && !Object.keys(spec.data?.paths ?? {}).some((p) => p.startsWith('/internal')));
// public contact form: validation, the honeypot, and an honest answer when mail is not configured (as in CI)
const badContact = await call('POST', '/contact', null, { name: 'A', email: 'nope', topic: 'jobs', message: 'hi' });
ok('contact form rejects invalid fields with 400', badContact.status === 400 && Array.isArray(badContact.data?.message), badContact.data);
const bot = await call('POST', '/contact', null, { name: 'Bot', email: 'bot@example.com', topic: 'other', message: 'cheap pills for sale', website: 'http://spam.example' });
ok('contact form accepts and drops a filled honeypot', bot.status === 200 && bot.data?.ok === true, bot.data);
const contact = await call('POST', '/contact', null, { name: 'Asha Rao', email: 'asha@example.in', topic: 'sales', message: 'We have 40 employees and want to move payroll.' });
ok('contact form sends, or says plainly that mail is not set up', (contact.status === 200 && contact.data?.ok) || (contact.status === 503 && contact.data?.code === 'CONTACT_UNAVAILABLE'), contact);
const forged = await call('GET', '/employees', `${A.split('.').slice(0, 2).join('.')}.forged-signature`);
ok('forged token -> 401', forged.status === 401 && forged.data?.code === 'SESSION_INVALID', forged.data);
ok('auth/me', (await call('GET', '/auth/me', emp)).data?.employee?.employeeCode === 'EMP005');
const ref = await refresh(admin.refreshToken);
ok('refreshed Supabase session works', ref.status === 200 && (await call('GET', '/auth/me', ref.accessToken)).data?.role === 'SUPER_ADMIN', ref);
ok('old endpoints are gone', (await call('POST', '/auth/login', null, { email: 'admin@jantahr.com', password: 'Admin@123' })).status === 404);
const stray = await signUp(`stray.${Date.now()}@example.com`, 'Stray12345');
const strayCall = await call('GET', '/auth/me', stray.accessToken);
ok('Supabase user without a JantaHR account -> NO_ACCOUNT', strayCall.status === 401 && strayCall.data?.code === 'NO_ACCOUNT', strayCall.data);
ok('set-password needs an email link, not a password session', (await call('POST', '/auth/set-password', emp, { newPassword: 'Another123' })).status === 403);

// ---- RBAC ----
ok('employee cannot list employees', (await call('GET', '/employees', emp)).status === 403);
ok('employee cannot create employee', (await call('POST', '/employees', emp, {})).status === 403);
ok('employee cannot see payroll runs', (await call('GET', '/payroll/runs', emp)).status === 403);
ok('manager cannot see payroll runs', (await call('GET', '/payroll/runs', mgr)).status === 403);
ok('auditor cannot create', (await call('POST', '/departments', aud, { name: 'X' })).status === 403);
ok('auditor can read payroll runs', (await call('GET', '/payroll/runs', aud)).status === 200);

// ---- core HR ----
const list = await call('GET', '/employees?limit=50', A);
ok('admin employee list 15', list.data?.total === 15, list.data?.total);
const e5 = list.data.items.find((e) => e.employeeCode === 'EMP005');
ok('admin sees full PAN', e5?.panNumber === 'EESPS5005E', e5?.panNumber);
const mgrList = await call('GET', '/employees?limit=50', mgr);
ok('manager sees team only (self + reportees)', mgrList.data?.total === 5, mgrList.data?.total);
const mgrView = mgrList.data.items.find((e) => e.employeeCode === 'EMP005');
ok('manager sees masked PAN', /^\*+005E$/.test(mgrView?.panNumber || ''), mgrView?.panNumber);
ok('manager does not see CTC', mgrView && mgrView.ctc === undefined);
const audList = await call('GET', '/employees?limit=50', aud);
const audE5 = audList.data.items.find((e) => e.employeeCode === 'EMP005');
ok('auditor PAN masked, contact hidden', /^\*+005E$/.test(audE5?.panNumber || '') && audE5.phone === undefined && audE5.ctc === undefined, audE5);
const dir = await call('GET', '/employees/directory', emp);
ok('directory for employee', dir.data?.length >= 14, dir.data?.length);
const org = await call('GET', '/employees/org-chart', emp);
ok('org chart root is CEO', org.data?.[0]?.name?.startsWith('Aarav') && org.data[0].children.length >= 3, org.data?.[0]);
ok('employee cannot open other employee', (await call('GET', `/employees/${list.data.items[0].id}`, emp)).status === 403);
ok('employee me', (await call('GET', '/employees/me', emp)).data?.bankAccountNumber?.length > 8);

const newEmp = await call('POST', '/employees', hr, { firstName: 'Test', lastName: 'Joiner', email: 'test.joiner@jantahr.com', gender: 'MALE', dateOfJoining: day(cur, 1), panNumber: 'ZZZZZ9999Z', ctc: 1500000, state: 'Maharashtra' });
ok('create employee', newEmp.status === 201 && !!newEmp.data.temporaryPassword, newEmp);
ok('duplicate email rejected', (await call('POST', '/employees', hr, { firstName: 'T', lastName: 'J', email: 'test.joiner@jantahr.com', gender: 'MALE', dateOfJoining: day(cur, 1) })).status === 400);
ok('invalid PAN rejected', (await call('POST', '/employees', hr, { firstName: 'T', lastName: 'J', email: 'x1@jantahr.com', gender: 'MALE', dateOfJoining: day(cur, 1), panNumber: 'bad' })).status === 400);
ok('HR cannot create super admin', (await call('POST', '/employees', hr, { firstName: 'T', lastName: 'J', email: 'x2@jantahr.com', gender: 'MALE', dateOfJoining: day(cur, 1), role: 'SUPER_ADMIN' })).status === 403);
ok('new employee gets leave allocated + onboarding', (await call('GET', `/leave/balance?employeeId=${newEmp.data.id}`, hr)).data?.length >= 3 && (await call('GET', `/lifecycle/onboarding/employee/${newEmp.data.id}`, hr)).data?.tasks?.length >= 5);
const newLogin = await signIn('test.joiner@jantahr.com', newEmp.data.temporaryPassword);
ok('new employee can sign in with the temporary password, must change it', newLogin.status === 200 && (await call('GET', '/auth/me', newLogin.accessToken)).data?.mustChangePassword === true, newLogin);
ok('change password needs the current one', (await call('POST', '/auth/change-password', newLogin.accessToken, { currentPassword: 'Wrong12345', newPassword: 'Newpass123' })).status === 400);
const chg = await call('POST', '/auth/change-password', newLogin.accessToken, { currentPassword: newEmp.data.temporaryPassword, newPassword: 'Newpass123' });
ok('change password', chg.status === 200 && (await call('GET', '/auth/me', newLogin.accessToken)).data?.mustChangePassword === false, chg);
ok('temporary password no longer works, new one does', (await signIn('test.joiner@jantahr.com', newEmp.data.temporaryPassword)).status === 400 && (await signIn('test.joiner@jantahr.com', 'Newpass123')).status === 200);
const joinerSession = await signIn('test.joiner@jantahr.com', 'Newpass123');
await new Promise((r) => setTimeout(r, 1100)); // token iat has 1 s resolution
const reset = await call('POST', `/employees/${newEmp.data.id}/reset-password`, hr);
ok('HR reset issues a new temporary password', reset.status === 201 && !!reset.data?.temporaryPassword, reset.data);
const afterReset = await call('GET', '/auth/me', joinerSession.accessToken);
ok('HR reset signs the employee out everywhere', afterReset.status === 401, afterReset.data);
ok('HR-issued password signs in', (await signIn('test.joiner@jantahr.com', reset.data.temporaryPassword)).status === 200);
const susp = await call('POST', `/employees/${newEmp.data.id}/status`, hr, { status: 'SUSPENDED' });
ok('suspended employee is refused by Supabase and the API', susp.status === 201 && (await signIn('test.joiner@jantahr.com', reset.data.temporaryPassword)).status === 400, susp.data);
ok('reactivated employee signs in again', (await call('POST', `/employees/${newEmp.data.id}/status`, hr, { status: 'ACTIVE' })).status === 201 && (await signIn('test.joiner@jantahr.com', reset.data.temporaryPassword)).status === 200);
const importCsv = await call('POST', '/employees/import', hr, { csv: `firstName,lastName,email,gender,dateOfJoining,department,designation,ctc\nCsv,One,csv.one@jantahr.com,FEMALE,${day(cur, 1)},Sales,Account Executive,600000\nBad,Row,not-an-email,MALE,${day(cur, 1)},,,` });
ok('CSV import 1 ok 1 failed', importCsv.data?.createdCount === 1 && importCsv.data?.failedCount === 1, importCsv.data);

const depts = await call('GET', '/departments', hr);
ok('departments', depts.data?.length >= 5);
const newDept = await call('POST', '/departments', hr, { name: 'Legal' });
ok('create dept', newDept.status === 201);
ok('dept cycle rejected', (await call('PATCH', `/departments/${newDept.data.id}`, hr, { parentDepartmentId: newDept.data.id })).status === 400);
ok('company get', (await call('GET', '/company', emp)).data?.name === 'Sahyadri Softworks');
const setup = await call('GET', '/company/setup-status', hr);
ok('setup status: established company is complete', setup.status === 200 && setup.data.complete === true && setup.data.done === setup.data.total && setup.data.steps.length === 6, JSON.stringify(setup.data?.steps));
ok('setup status is admin-only', (await call('GET', '/company/setup-status', emp)).status === 403);
ok('states list is public (the sign-up form loads it before sign-in)', (await call('GET', '/masters/states', null)).data?.length >= 28);
ok('holiday calendar', (await call('GET', `/holidays/calendar?year=${cur.y}`, emp)).data?.length >= 5);
ok('announcements', (await call('GET', '/announcements', emp)).data?.length >= 2);
const pols = await call('GET', '/policies', emp);
ok('policies', pols.data?.length === 4);
ok('ack policy', (await call('POST', `/policies/${pols.data[0].id}/acknowledge`, emp)).status === 201);

// ---- leave ----
const bal = await call('GET', '/leave/balance', emp);
const cl = bal.data?.find((b) => b.leaveType === 'Casual Leave');
const plb = bal.data?.find((b) => b.leaveType === 'Privilege Leave');
ok('leave balances exist (CL, PL accrued)', !!cl && !!plb && plb.available > 0, bal.data);
const types = await call('GET', '/leave/types', emp);
const clType = types.data.find((t) => t.name === 'Casual Leave');
const lop = types.data.find((t) => t.name === 'Leave Without Pay');
const prev = await call('POST', '/leave/preview', emp, { leaveTypeId: clType.id, fromDate: wk[0], toDate: plusDays(wk[0], 2) });
ok('leave preview', prev.data?.totalDays === 3, prev.data);
// sandwich rule: Fri -> Mon counts the weekend in between
const sand = await call('POST', '/leave/preview', emp, { leaveTypeId: clType.id, fromDate: plusDays(wk[1], 4), toDate: plusDays(wk[1], 7) });
ok('sandwich rule: Fri..Mon CL = 4 days', sand.data?.totalDays === 4, sand.data);
const empId = (await call('GET', '/auth/me', emp)).data.employee.id;
const clUsedIn = async (y) => Number((await call('GET', `/leave/allocations?employeeId=${empId}`, A)).data?.find((a) => a.leaveType.name === 'Casual Leave' && a.fromDate.startsWith(String(y)))?.usedLeaves ?? NaN);
const clUsedBefore = await clUsedIn(wk[2].slice(0, 4));
const apply = await call('POST', '/leave/applications', emp, { leaveTypeId: clType.id, fromDate: wk[2], toDate: plusDays(wk[2], 1), reason: 'smoke' });
ok('apply leave', apply.status === 201, apply.data);
ok('overlapping leave rejected', (await call('POST', '/leave/applications', emp, { leaveTypeId: clType.id, fromDate: plusDays(wk[2], 1), toDate: plusDays(wk[2], 2) })).status === 400);
ok('insufficient balance rejected', (await call('POST', '/leave/applications', emp, { leaveTypeId: clType.id, fromDate: day(addMonths(cur, 4), 1), toDate: day(addMonths(cur, 5), 28) })).status === 400);
ok('employee cannot approve own', (await call('POST', `/leave/applications/${apply.data.id}/approve`, emp, {})).status === 403);
const other = (await call('GET', '/leave/applications?scope=team&status=OPEN', mgr)).data;
ok('manager sees team leave', other.items?.some((l) => l.id === apply.data.id), other.total);
const appr = await call('POST', `/leave/applications/${apply.data.id}/approve`, mgr, { comment: 'ok' });
ok('manager approves', appr.data?.status === 'APPROVED', appr.data);
const clUsedAfter = await clUsedIn(wk[2].slice(0, 4));
ok('balance reduced by 2', clUsedAfter === clUsedBefore + 2, { before: clUsedBefore, after: clUsedAfter });
const cancel = await call('POST', `/leave/applications/${apply.data.id}/cancel`, emp);
ok('cancel approved future leave restores balance', cancel.data?.status === 'CANCELLED' && (await call('GET', '/leave/balance', emp)).data.find((b) => b.leaveType === 'Casual Leave').used === cl.used);
// leave across 31 December: each year's days come from that year's allocation (next year's is created on demand), and a cancel gives back exactly that
{
  // an employee can cancel only leave that has not started, so from 29 December on use the coming year end
  const yr = today >= `${cur.y}-12-29` ? cur.y + 1 : cur.y, from = `${yr}-12-29`, to = `${yr + 1}-01-02`;
  const pv = await call('POST', '/leave/preview', emp, { leaveTypeId: clType.id, fromDate: from, toDate: to });
  const parts = pv.data?.byYear || [];
  ok('cross-year preview splits the days by year', parts.length === 2 && parts[0].year === yr && parts[1].year === yr + 1 && parts.reduce((t, p) => t + p.days, 0) === pv.data.totalDays, pv.data);
  // the seed gives this employee an approved leave 9-10 days from today, which in late December can fall inside this window
  const mine = (await call('GET', '/leave/applications?scope=mine', emp)).data?.items || [];
  const taken = mine.find((l) => ['OPEN', 'APPROVED'].includes(l.status) && l.fromDate.slice(0, 10) <= to && l.toDate.slice(0, 10) >= from);
  if (taken) console.log(`  - cross-year leave: ${taken.fromDate.slice(0, 10)} to ${taken.toDate.slice(0, 10)} is already on leave; split checked by preview only`);
  else if (parts.length === 2 && parts.every((p) => p.available >= p.days)) {
    const [b0, b1] = [await clUsedIn(yr), await clUsedIn(yr + 1)];
    const x = await call('POST', '/leave/applications', emp, { leaveTypeId: clType.id, fromDate: from, toDate: to, reason: 'smoke: year end' });
    ok('apply cross-year leave', x.status === 201, x.data);
    ok('approve cross-year leave', (await call('POST', `/leave/applications/${x.data?.id}/approve`, mgr, {})).data?.status === 'APPROVED');
    const [a0, a1] = [await clUsedIn(yr), await clUsedIn(yr + 1)];
    ok('each year is charged its own days', a0 === b0 + parts[0].days && a1 === b1 + parts[1].days, { b0, b1, a0, a1, parts });
    ok('cancel cross-year leave', (await call('POST', `/leave/applications/${x.data?.id}/cancel`, emp)).data?.status === 'CANCELLED');
    ok('cancel refunds each year exactly', (await clUsedIn(yr)) === b0 && (await clUsedIn(yr + 1)) === b1);
  } else console.log('  - cross-year leave: not enough Casual Leave left to apply; split checked by preview only');
}
ok('leave calendar', (await call('GET', `/leave/calendar?year=${cur.y}&month=${cur.m}`, mgr)).status === 200);
const typeInUse = await call('DELETE', `/leave/types/${clType.id}`, A);
ok('deleting a leave type in use needs confirmation', typeInUse.status === 400 && /in use/.test(typeInUse.data?.message ?? ''), typeInUse.data);
ok('the admin list shows how much a leave type is used', (await call('GET', '/leave/types', A)).data?.find((t) => t.id === clType.id)?._count?.leaveAllocations > 0);
ok('maternity not for male', (await call('POST', '/leave/applications', emp, { leaveTypeId: types.data.find((t) => t.name === 'Maternity Leave').id, fromDate: wk[3], toDate: plusDays(wk[3], 2) })).status === 400);
// Privilege Leave accrues 1.25 days a month, so on 1 January only 1.25 days are there: ask for one day
const encash = await call('POST', '/leave/encashments', emp, { leaveTypeId: types.data.find((t) => t.name === 'Privilege Leave').id, days: 1 });
ok('leave encashment request', encash.status === 201, encash.data);

// ---- approvals follow the reporting line, not the MANAGER role ----
// Rohan (payroll@, PAYROLL_ADMIN) is the reporting manager of EMP012 (Pooja) and EMP015 (the auditor).
const pooja = (await login('pooja.desai@jantahr.com', 'Demo@1234')).accessToken;
const me = async (t) => (await call('GET', '/auth/me', t)).data?.hasReportees;
ok('auth/me hasReportees follows the reporting line', (await me(pay)) === true && (await me(mgr)) === true && (await me(emp)) === false && (await me(aud)) === false);
const pLeave = await call('POST', '/leave/applications', pooja, { leaveTypeId: clType.id, fromDate: wk[4], toDate: wk[4], reason: 'smoke: reporting line' });
ok('EMP012 applies leave', pLeave.status === 201, pLeave.data);
const payQueue = await call('GET', '/leave/applications/pending', pay);
ok('payroll admin sees only their reportees in the leave queue', payQueue.data?.some((l) => l.id === pLeave.data.id) && payQueue.data.every((l) => ['EMP012', 'EMP015'].includes(l.employee.employeeCode)), payQueue.data?.map?.((l) => l.employee.employeeCode));
ok('manager queue excludes another line', !(await call('GET', '/leave/applications/pending', mgr)).data?.some((l) => l.id === pLeave.data.id));
ok('auditor has no approvals queue', (await call('GET', '/leave/applications/pending', aud)).status === 403);
ok('auditor cannot approve a reportee leave', (await call('POST', `/leave/applications/${pLeave.data.id}/approve`, aud, {})).status === 403);
ok('manager of another line cannot approve EMP012', (await call('POST', `/leave/applications/${pLeave.data.id}/approve`, mgr, {})).status === 403);
ok('EMP012 cannot approve own leave', (await call('POST', `/leave/applications/${pLeave.data.id}/approve`, pooja, {})).status === 403);
const pAppr = await call('POST', `/leave/applications/${pLeave.data.id}/approve`, pay, { comment: 'ok' });
ok('payroll@ approves leave for EMP012 (reporting manager)', pAppr.data?.status === 'APPROVED', pAppr.data);
const pReq = await call('POST', '/attendance/requests', pooja, { fromDate: plusDays(nextWk[0], 1), requestType: 'WFH', reason: 'smoke: reporting line' });
ok('EMP012 raises attendance request', pReq.status === 201, pReq.data);
const payAtt = await call('GET', '/attendance/requests?status=PENDING&scope=approvals', pay);
ok('approvals-scoped attendance queue: reportees only', payAtt.data?.some((r) => r.id === pReq.data.id) && payAtt.data.every((r) => ['EMP012', 'EMP015'].includes(r.employee.employeeCode)), payAtt.data?.length);
ok('auditor cannot approve attendance request', (await call('POST', `/attendance/requests/${pReq.data.id}/approve`, aud, {})).status === 403);
ok('payroll@ approves EMP012 attendance request', (await call('POST', `/attendance/requests/${pReq.data.id}/approve`, pay, {})).data?.status === 'APPROVED');
const payTeam = await call('GET', '/reports/dashboard/manager', pay);
ok('team dashboard for a non-MANAGER line manager', payTeam.data?.teamSize === 2, payTeam.data?.teamSize);
ok('ESS shows approval counts to a non-MANAGER line manager', (await call('GET', '/reports/dashboard/ess', pay)).data?.pendingApprovals !== null);
ok('ESS shows no approval counts to an individual contributor', (await call('GET', '/reports/dashboard/ess', emp)).data?.pendingApprovals === null);

// ---- attendance ----
const st0 = await call('GET', '/attendance/status', emp);
ok('attendance status', st0.status === 200 && st0.data.checkedIn === false, st0.data);
const pIn = await call('POST', '/attendance/punch', emp, {});
ok('punch in', pIn.data?.checkedIn === true, pIn.data);
ok('duplicate punch blocked', (await call('POST', '/attendance/punch', emp, {})).status === 400);
const myLog = await call('GET', '/attendance/me', emp);
ok('month log has today present', myLog.data?.days?.some((d) => d.status === 'PRESENT' && d.inTime), myLog.data?.summary);
ok('daily view (manager)', (await call('GET', '/attendance/daily', mgr)).data?.items?.length === 5);
ok('summary (hr)', (await call('GET', '/attendance/summary', hr)).data?.length >= 15);
const reg = await call('POST', '/attendance/requests', emp, { fromDate: nextWk[0], requestType: 'WFH', reason: 'Internet repair visit' });
ok('WFH request', reg.status === 201, reg.data);
ok('manager approves request', (await call('POST', `/attendance/requests/${reg.data.id}/approve`, mgr, {})).data?.status === 'APPROVED');
ok('geo-fence create + block', await (async () => {
  await call('POST', '/attendance/locations', hr, { name: 'HQ', latitude: 19.0596, longitude: 72.8656, radiusMeters: 200 });
  const r = await call('POST', '/attendance/punch', mgr, { latitude: 12.97, longitude: 77.59 }); // Bengaluru
  const locs = await call('GET', '/attendance/locations', hr);
  await call('DELETE', `/attendance/locations/${locs.data[0].id}`, hr);
  return r.status === 400 && /HQ/.test(JSON.stringify(r.data));
})());
const dev = await call('POST', '/attendance/devices', hr, { name: 'Lobby ZK', serialNo: 'ZK123456' });
ok('register biometric device', !!dev.data?.apiKey, dev.data);
const push = await fetch(BASE + '/attendance/biometric/push', { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-serial': 'ZK123456', 'x-device-key': dev.data.apiKey }, body: JSON.stringify({ punches: [{ employeeCode: 'EMP008', time: new Date(Date.now() - 3600000).toISOString(), type: 'IN' }, { employeeCode: 'NOPE', time: new Date().toISOString() }] }) });
const pushData = await push.json();
ok('biometric push', push.status === 200 && pushData.stored === 1 && pushData.unknownEmployees.includes('NOPE'), pushData);
ok('biometric bad key rejected', (await fetch(BASE + '/attendance/biometric/push', { method: 'POST', headers: { 'content-type': 'application/json', 'x-device-serial': 'ZK123456', 'x-device-key': 'x' }, body: JSON.stringify({ punches: [{ employeeCode: 'EMP008', time: new Date().toISOString() }] }) })).status === 401);
const shifts = await call('GET', '/attendance/shifts', hr);
ok('shifts', shifts.data?.length >= 1);
const csvImp = await call('POST', '/attendance/import', hr, { csv: `employeeCode,date,status,inTime,outTime\nEMP013,${today},PRESENT,09:30,18:30\nEMP999,${today},PRESENT,,` });
ok('attendance import 1 ok 1 fail', csvImp.data?.imported === 1 && csvImp.data?.failed === 1, csvImp.data);

// ---- payroll ----
const runs = await call('GET', '/payroll/runs', pay);
ok(`${PAID_MONTHS} processed payroll runs`, runs.data?.length === PAID_MONTHS && runs.data.every((r) => r.status === 'PAID'), runs.data?.map((r) => r.status));
const runDetail = await call('GET', `/payroll/runs/${runs.data[0].id}`, pay);
ok('run detail has slips', runDetail.data?.slips?.length >= 13, runDetail.data?.slips?.length);
const s5 = runDetail.data.slips.find((s) => s.employee.employeeCode === 'EMP005');
ok('EMP005 slip: earnings/deductions reconcile', s5 && Math.abs(s5.grossPay - s5.totalDeductions - s5.netPay) < 1 && s5.earnings.length >= 3, s5);
ok('PF at 12% of the wage ceiling, PT 200 (MH)', s5?.pfEmployee === Math.round(0.12 * pfCeiling(last)) && s5?.professionalTax === 200, { pf: s5?.pfEmployee, pt: s5?.professionalTax });
const s13 = runDetail.data.slips.find((s) => s.employee.employeeCode === 'EMP013');
ok('EMP013 (₹2.4L CTC) ESI applies, no TDS', s13?.esiEmployee > 0 && s13?.tds === 0, s13);
const s6 = runDetail.data.slips.find((s) => s.employee.employeeCode === 'EMP006');
ok('Karnataka employee PT 200 (or Feb 300)', [200, 300].includes(s6?.professionalTax), s6?.professionalTax);
const s12 = runDetail.data.slips.find((s) => s.employee.employeeCode === 'EMP012');
ok('loan EMI deducted', s12?.loanDeduction === 10000, s12?.loanDeduction);
const s1 = runDetail.data.slips.find((s) => s.employee.employeeCode === 'EMP001');
ok('CEO pays TDS', s1?.tds > 0, s1?.tds);
const mySlips = await call('GET', '/payroll/payslips/me', emp);
ok('employee sees own payslips', mySlips.data?.length === PAID_MONTHS, mySlips.data?.length);
const pdf = await fetch(`${BASE}/payroll/payslips/${mySlips.data[0].id}/pdf`, { headers: { authorization: `Bearer ${emp}` } });
const pdfBuf = Buffer.from(await pdf.arrayBuffer());
ok('payslip PDF', pdf.status === 200 && pdfBuf.slice(0, 4).toString() === '%PDF' && pdfBuf.length > 2000, pdf.status);
ok('other employee slip forbidden', (await call('GET', `/payroll/payslips/${s1.id}`, emp)).status === 403);
const prevw = await call('GET', '/payroll/preview?employeeId=' + s5.employeeId + `&month=${cur.m}&year=${cur.y}`, pay);
ok('payroll preview current month', prevw.status === 200 && prevw.data.grossPay > 0, prevw.data);
const comps = await call('GET', '/payroll/components', pay);
ok('components incl statutory', comps.data?.some((c) => c.abbr === 'PF' && c.isStatutory));
const structs = await call('GET', '/payroll/structures', pay);
const prevS = await call('POST', '/payroll/structures/preview', pay, { salaryStructureId: structs.data[0].id, ctc: 1200000 });
ok('structure preview: 12L CTC -> basic 50000 (labour-code 50%), HRA 20000', prevS.data?.monthly?.find((m) => m.abbr === 'BASIC')?.monthly === 50000 && prevS.data.monthly.find((m) => m.abbr === 'HRA')?.monthly === 20000 && prevS.data.grossMonthly > 90000, prevS.data);
const badStruct = await call('POST', '/payroll/structures', pay, { name: 'Bad', components: [{ componentId: comps.data.find((c) => c.abbr === 'BASIC').id, formula: 'MONTHLY_CTC * ' }] });
ok('bad formula rejected', badStruct.status === 400, badStruct.data);
const badStruct2 = await call('POST', '/payroll/structures', pay, { name: 'Bad2', components: [{ componentId: comps.data.find((c) => c.abbr === 'BASIC').id, formula: 'NOPE * 2' }] });
ok('unknown variable rejected', badStruct2.status === 400 && /Unknown variable/.test(JSON.stringify(badStruct2.data)));
const q24 = await call('GET', `/payroll/reports/ecr?month=${last.m}&year=${last.y}&format=json`, pay);
ok('ECR json', q24.data?.rows?.length >= 12 && q24.data.text.includes('#~#'), q24.data?.rows?.length);
const ecrTxt = await fetch(`${BASE}/payroll/reports/ecr?month=${last.m}&year=${last.y}`, { headers: { authorization: `Bearer ${pay}` } });
ok('ECR txt download', (await ecrTxt.text()).split('\n').length >= 12);
ok('ESI report', (await call('GET', `/payroll/reports/esi?month=${last.m}&year=${last.y}&format=json`, pay)).data?.rows?.length >= 1);
ok('PT report', (await call('GET', `/payroll/reports/pt?month=${last.m}&year=${last.y}&format=json`, pay)).data?.total > 0);
const bank = await call('GET', `/payroll/reports/bank-advice?month=${last.m}&year=${last.y}&format=json`, pay);
ok('bank advice has accounts', bank.data?.rows?.length >= 12 && bank.data.rows[0].account_number.length >= 8 && bank.data.missingBankDetails.length <= 1, bank.data?.missingBankDetails);
ok('salary register', (await call('GET', `/payroll/reports/register?month=${last.m}&year=${last.y}&format=json`, pay)).data?.rows?.length >= 12);
ok('24Q extract', (await call('GET', `/payroll/reports/24q?fy=${fyOf(last)}&quarter=${Math.floor(((last.m + 8) % 12) / 3) + 1}&format=json`, pay)).data?.totalTds > 0);
ok('bonus report', (await call('GET', `/payroll/reports/bonus?fy=${fyOf(last)}&rate=8.33&format=json`, pay)).status === 200);
const f16 = await fetch(`${BASE}/payroll/tax/form16?fy=${fyOf(last)}`, { headers: { authorization: `Bearer ${emp}` } });
ok('Form 16 summary PDF', f16.status === 200 && Buffer.from(await f16.arrayBuffer()).slice(0, 4).toString() === '%PDF', f16.status);
ok('default components include exempt allowances (Rules 2026)', ['CEA', 'HOSTEL', 'MEAL'].every((a) => comps.data?.find((c) => c.abbr === a)?.exemptionCode), comps.data?.map((c) => [c.abbr, c.exemptionCode]));
ok('invalid exemption code rejected', (await call('POST', '/payroll/components', pay, { name: 'Odd', abbr: 'ODD', type: 'EARNING', exemptionCode: 'FUEL' })).status === 400);
const mealC = await call('POST', '/payroll/components', pay, { name: 'Food Card', abbr: 'FOODCARD', type: 'EARNING', exemptionCode: 'MEAL' });
ok('component with meal exemption', mealC.status === 201 && mealC.data.exemptionCode === 'MEAL', mealC.data);
const cmp = await call('GET', '/payroll/tax/compare', emp);
ok('regime comparison', cmp.data?.old?.totalTax > 0 && cmp.data?.new?.totalTax > 0 && ['OLD', 'NEW'].includes(cmp.data.recommended), cmp.data);
ok('declaration me', (await call('GET', '/payroll/tax/declaration/me', emp)).data?.declaration?.status === 'APPROVED');
ok('approved declaration locked', (await call('PUT', '/payroll/tax/declaration/me', emp, { taxRegime: 'NEW' })).status === 400);
const cats = await call('GET', '/payroll/tax/categories', emp);
ok('tax categories', cats.data?.length >= 6);
const loanList = await call('GET', '/payroll/loans', pay);
ok('loans (6 EMIs, all recovered in the paid months)', loanList.data?.length === 1 && loanList.data[0].paidInstallments === 6 && Number(loanList.data[0].outstanding) === 0, loanList.data?.[0]);
// a fresh loan recovered by this month's run: approve takes one instalment, reopen gives exactly that back
const newLoan = await call('POST', '/payroll/loans', pay, { employeeId: (await call('GET', '/auth/me', emp)).data.employee.id, principal: 5000, totalInstallments: 3, startDate: day(cur, 1), reason: 'smoke: reopen check' });
ok('create a loan for the current month', newLoan.status === 201 && Number(newLoan.data?.emi) === 1667, newLoan.data);
// new run for the current month -> generate; approve; then locked
const curRun = await call('POST', '/payroll/runs', pay, { month: cur.m, year: cur.y });
ok('create current-month run', curRun.status === 201 && curRun.data.generated >= 13, { s: curRun.status, g: curRun.data?.generated, sk: curRun.data?.skipped });
const curId = curRun.data?.run?.id;
const curSkipped = (curRun.data?.skipped || []).map((x) => `${x.employeeCode}:${x.reason}`);
console.log('  (current month skipped:', curSkipped.join(' | ') || 'none', ')');
ok('duplicate run just regenerates', (await call('POST', '/payroll/runs', pay, { month: cur.m, year: cur.y })).data?.run?.id === curId);
ok('cannot mark paid before approve', (await call('POST', `/payroll/runs/${curId}/paid`, pay)).status === 400);
ok('approve current month', (await call('POST', `/payroll/runs/${curId}/approve`, pay)).data?.status === 'APPROVED');
const newLoanApproved = ((await call('GET', '/payroll/loans', pay)).data || []).find((l) => l.id === newLoan.data?.id);
ok('approve recovers one instalment of the new loan', newLoanApproved?.paidInstallments === 1 && Number(newLoanApproved.outstanding) === 3333, newLoanApproved);
ok('leave apply blocked after payroll approval', (await call('POST', '/leave/applications', emp, { leaveTypeId: clType.id, fromDate: day(cur, 28), toDate: day(cur, 28) })).status === 400);
ok('reopen current month', (await call('POST', `/payroll/runs/${curId}/reopen`, pay)).data?.status === 'GENERATED');
const loansNow = (await call('GET', '/payroll/loans', pay)).data || [];
const oldLoanAfter = loansNow.find((l) => l.id === loanList.data?.[0]?.id);
ok('reopen leaves a loan recovered in earlier months as it was', oldLoanAfter?.status === loanList.data?.[0]?.status && oldLoanAfter.paidInstallments === 6 && Number(oldLoanAfter.outstanding) === 0, oldLoanAfter);
const newLoanAfter = loansNow.find((l) => l.id === newLoan.data?.id);
ok('reopen puts back exactly the instalment approval recovered', newLoanAfter?.status === 'ACTIVE' && newLoanAfter.paidInstallments === 0 && Number(newLoanAfter.outstanding) === 5000, newLoanAfter);
// it was approved once (payslips were published), so after the reopen it can be corrected but never deleted
const delAfterReopen = await call('DELETE', `/payroll/runs/${curId}`, pay);
ok('a run approved once cannot be deleted after a reopen', delAfterReopen.status === 400 && /approved once/.test(delAfterReopen.data?.message ?? ''), delAfterReopen.data);
ok('close the smoke-test loan', (await call('POST', `/payroll/loans/${newLoan.data?.id}/close`, pay)).status < 300);

// ---- lifecycle / performance / expenses / helpdesk / recruitment ----
// read-only roles can open every screen their menu links to; bank advice (full account numbers) stays with payroll staff
ok('auditor reads the recruitment funnel and pending tax declarations', (await call('GET', '/recruitment/funnel', aud)).status === 200 && (await call('GET', '/payroll/tax/declarations?status=PENDING', aud)).status === 200);
ok('auditor cannot approve a tax declaration or download bank advice', (await call('POST', '/payroll/tax/declarations/x/approve', aud)).status === 403 && (await call('GET', `/payroll/reports/bank-advice?month=${last.m}&year=${last.y}&format=json`, aud)).status === 403);
const cyclesForAud = await call('GET', '/performance/cycles', aud);
ok('auditor and payroll admin read an appraisal cycle summary', cyclesForAud.data?.length >= 1 && (await call('GET', `/performance/cycles/${cyclesForAud.data[0].id}/summary`, aud)).status === 200 && (await call('GET', `/performance/appraisals/cycle/${cyclesForAud.data[0].id}`, pay)).status === 200);
ok('receipt download without a key is a 400, not a server error', (await call('GET', '/expenses/receipts/download', hr)).status === 400);
ok('onboarding list (new joiners only open)', (await call('GET', '/lifecycle/onboarding', hr)).data?.length >= 2);
const seps = await call('GET', '/lifecycle/separations', hr);
ok('pending resignation from seed', seps.data?.length === 1 && seps.data[0].status === 'PENDING', seps.data);
const sepApprove = await call('POST', `/lifecycle/separations/${seps.data[0].id}/approve`, hr, {});
ok('approve resignation creates clearances', sepApprove.data?.clearances?.length === 5, sepApprove.data);
const fnf = await call('POST', `/lifecycle/separations/${seps.data[0].id}/fnf`, pay, {});
ok('F&F computes', fnf.status === 201 && typeof fnf.data.netPayable === 'number', fnf.data);
ok('F&F approve blocked by pending clearance', (await call('POST', `/lifecycle/separations/${seps.data[0].id}/fnf/approve`, pay)).status === 400);
const cycles = await call('GET', '/performance/cycles', hr);
ok('perf cycles', cycles.data?.length === 2);
const prevCycle = cycles.data.find((c) => c.name.startsWith('Annual'));
ok('cycle summary', (await call('GET', `/performance/cycles/${prevCycle.id}/summary`, hr)).data?.averageRating > 0);
const apps = await call('GET', `/performance/appraisals/cycle/${prevCycle.id}`, hr);
const done = apps.data.find((a) => a.status === 'COMPLETED' && Number(a.salaryRevisionPercent) > 0 && a.employee.employeeCode === 'EMP005');
ok('completed appraisal w/ revision', !!done, apps.data?.map((a) => a.status));
ok('goals visible', (await call('GET', '/performance/goals', emp)).data?.length >= 1);
// a goal someone sets for themselves waits for their manager, who can now see and decide it
const ownGoal = await call('POST', '/performance/goals', emp, { title: 'Ship the leave calendar export', weightage: 10, startDate: '2027-01-01', endDate: '2027-03-31' });
ok('own goal waits for approval', ownGoal.status === 201 && ownGoal.data.status === 'PENDING', ownGoal.data);
const pendingGoals = await call('GET', '/performance/goals/pending', mgr);
ok('manager sees the goal to approve', pendingGoals.data?.some?.((g) => g.id === ownGoal.data.id && g.employee?.employeeCode), pendingGoals.data);
const empPending = await call('GET', '/performance/goals/pending', emp);
ok('someone without reportees has no goals to approve', empPending.status === 200 && empPending.data.length === 0, empPending.data);
ok('manager approves the goal', (await call('POST', `/performance/goals/${ownGoal.data.id}/approve`, mgr)).data?.status === 'APPROVED');
ok('a decided goal cannot be decided again', (await call('POST', `/performance/goals/${ownGoal.data.id}/reject`, mgr)).status === 400);
ok('employee told the goal was approved', JSON.stringify((await call('GET', '/notifications', emp)).data).includes('Goal approved'));
const exps = await call('GET', '/expenses/claims?scope=team', mgr);
ok('team expense claims', exps.data?.length >= 1);
ok('helpdesk tickets', (await call('GET', '/helpdesk/tickets?scope=all', hr)).data?.length === 1);
const jobs = await call('GET', '/recruitment/jobs', hr);
ok('jobs', jobs.data?.length === 2);
const cid = admin.user.company.id;
const pub = await call('GET', `/public/careers/company/${cid}`, null);
ok('public careers page (no auth)', pub.data?.jobs?.length === 2, pub.data);
ok('apply without privacy acceptance rejected', (await call('POST', `/public/careers/jobs/${pub.data.jobs[0].slug}/apply`, null, { name: 'No Consent', email: 'noconsent@example.com' })).status === 400);
const pj = await call('POST', `/public/careers/jobs/${pub.data.jobs[0].slug}/apply`, null, { name: 'Public Applicant', email: 'public@example.com', acceptedPrivacy: true });
ok('public apply', pj.status === 201, pj.data);
ok('duplicate application rejected', (await call('POST', `/public/careers/jobs/${pub.data.jobs[0].slug}/apply`, null, { name: 'Public Applicant', email: 'public@example.com', acceptedPrivacy: true })).status === 400);
ok('funnel', (await call('GET', '/recruitment/funnel', hr)).data?.APPLIED >= 1);

// ---- dashboards / reports / AI / notifications ----
const dAdmin = await call('GET', '/reports/dashboard/admin', hr);
ok('admin dashboard', dAdmin.data?.headcount?.active >= 15 && dAdmin.data.payrollTrend.length === PAID_MONTHS, dAdmin.data?.headcount);
const dMgr = await call('GET', '/reports/dashboard/manager', mgr);
ok('manager dashboard', dMgr.data?.teamSize === 4, dMgr.data?.teamSize);
const dEss = await call('GET', '/reports/dashboard/ess', emp);
ok('ESS dashboard', dEss.data?.leaveBalances?.length >= 3 && dEss.data?.latestPayslips?.length === 3 && dEss.data?.today?.checkedIn === true, Object.keys(dEss.data || {}));
ok('employee blocked from admin dashboard', (await call('GET', '/reports/dashboard/admin', emp)).status === 403);
const cat = await call('GET', '/reports/mis', hr);
ok('MIS catalog', cat.data?.length >= 15);
for (const k of cat.data.map((c) => c.key)) {
  const r = await call('GET', `/reports/mis/${k}`, hr);
  ok(`MIS ${k}`, r.status === 200 && Array.isArray(r.data?.rows), { s: r.status, d: r.data });
}
const csvRep = await fetch(`${BASE}/reports/mis/headcount?format=csv`, { headers: { authorization: `Bearer ${hr}` } });
ok('MIS csv', (await csvRep.text()).startsWith('department,headcount'));
const cr = await call('POST', '/reports/custom', hr, { entity: 'employees', columns: ['employee_code', 'name', 'department', 'ctc'], filters: [{ field: 'department', op: 'eq', value: 'Engineering' }], sortBy: 'ctc', sortDir: 'desc' });
ok('custom report filter+sort', cr.data?.rows?.length === 5 && cr.data.rows[0].ctc >= cr.data.rows[1].ctc, cr.data);
ok('custom report blocks unknown col', (await call('POST', '/reports/custom', hr, { entity: 'employees', columns: ['passwordHash'] })).status === 400);
const crA = await call('POST', '/reports/custom', aud, { entity: 'employees', columns: ['ctc'] });
ok('auditor cannot use ctc column', crA.status === 400, crA.data);
const chat1 = await call('POST', '/ai/chat', emp, { message: 'What is my leave balance?' });
ok('chatbot leave balance', chat1.data?.intent === 'leave_balance' && /Casual Leave/.test(chat1.data.reply), chat1.data);
ok('chatbot payslip', (await call('POST', '/ai/chat', emp, { message: 'show my latest payslip' })).data?.intent === 'payslip');
ok('chatbot tax', (await call('POST', '/ai/chat', emp, { message: 'which tax regime is better for me' })).data?.intent === 'tax');
const pol = await call('POST', '/ai/chat', emp, { message: 'how many days can I work from home per week?' });
ok('chatbot policy retrieval', /2 days/.test(pol.data?.reply || ''), pol.data);
ok('anomalies', (await call('GET', '/ai/anomalies', hr)).status === 200);
const attr = await call('GET', '/ai/attrition-risk', hr);
ok('attrition risk', attr.data?.employees?.length > 0 && attr.data.employees[0].factors, attr.data?.summary);
ok('employee blocked from attrition risk', (await call('GET', '/ai/attrition-risk', emp)).status === 403);
const notes = await call('GET', '/notifications', emp);
ok('notifications exist', notes.data?.unreadCount >= 1, notes.data?.unreadCount);
ok('mark all read', (await call('POST', '/notifications/read-all', emp)).data?.ok === true && (await call('GET', '/notifications/unread-count', emp)).data.count === 0);

// ---- tenancy isolation: sign up a second company ----
const oliviaEmail = `olivia.${Date.now().toString(36)}@other.example`; // Supabase accounts outlive a re-seed
const oliviaAuth = await signUp(oliviaEmail, 'Secret123');
const su = await call('POST', '/auth/provision', oliviaAuth.accessToken, { companyName: 'Other Corp', firstName: 'Olivia', lastName: 'Other' });
ok('company signup: Supabase account + provision', su.status === 201 && su.data?.role === 'SUPER_ADMIN', su.data);
ok('provision only once', (await call('POST', '/auth/provision', oliviaAuth.accessToken, { companyName: 'Again', firstName: 'Olivia' })).status === 409);
ok('an employee\'s email cannot be signed up again in Supabase', (await signUp('hr@jantahr.com', 'Takeover123')).status !== 200);
let O = oliviaAuth.accessToken;
ok('tenant B sees only itself', (await call('GET', '/employees', O)).data?.total === 1);
ok('tenant B cannot open tenant A employee', (await call('GET', `/employees/${list.data.items[0].id}`, O)).status === 404);
ok('tenant B has own defaults', (await call('GET', '/leave/types', O)).data?.length === 8 && (await call('GET', '/payroll/structures', O)).data?.length === 1);
ok('tenant B cannot see A payroll run', (await call('GET', `/payroll/runs/${runs.data[0].id}`, O)).status === 404);
ok('tenant B cannot approve A leave', (await call('POST', `/leave/applications/${apply.data.id}/approve`, O, {})).status === 404);
// leave year: tenant B switches January-December to April-March; its running year stretches to the next 31 March
{
  const me = (await call('GET', '/auth/me', O)).data;
  const allocsOf = async () => (await call('GET', `/leave/allocations?employeeId=${me.employee.id}`, O)).data || [];
  // a fresh seed may not have opened tenant B's current year yet: open it so there is a running balance to stretch
  // tenant B is a bare new company (no leave policy yet): give its Super Admin one balance for this calendar year
  const lt = ((await call('GET', '/leave/types', O)).data || []).find((t) => !t.isLWP && !t.isCompensatory && !t.applicableGender);
  const y = today.slice(0, 4);
  const ma = await call('POST', '/leave/allocations', O, { employeeId: me.employee.id, leaveTypeId: lt?.id, days: 5, fromDate: `${y}-01-01`, toDate: `${y}-12-31`, reason: 'smoke' });
  ok('tenant B has a running balance for this calendar year', ma.status < 300, ma.data);
  const before = await allocsOf();
  const running = before.filter((x) => x.fromDate.slice(0, 10) <= today && x.toDate.slice(0, 10) >= today);
  const yearEnd = running.map((x) => x.toDate.slice(0, 10)).sort().pop();
  const endY = Number(yearEnd?.slice(0, 4));
  const expectEnd = yearEnd?.slice(5) <= '03-31' ? `${endY}-03-31` : `${endY + 1}-03-31`;
  ok('HR (not the Super Admin) cannot change the leave year', (await call('PUT', '/company/leave-year', hr, { startMonth: 4 })).status === 403);
  const pv = await call('GET', '/company/leave-year/preview?startMonth=4', O);
  ok('leave year preview: the running year stretches to the next 31 March', pv.status === 200 && pv.data?.stretchTo === expectEnd && pv.data?.allocations === running.length, pv.data);
  const sw = await call('PUT', '/company/leave-year', O, { startMonth: 4 });
  ok('Super Admin switches the leave year to April-March', sw.status === 200 && sw.data?.done === true, sw.data);
  const after = await allocsOf();
  ok('every running balance now ends on that 31 March, none duplicated', after.length === before.length && after.filter((x) => running.some((r) => r.id === x.id)).every((x) => x.toDate.slice(0, 10) === expectEnd), after.map((x) => x.toDate));
  ok('the monthly accrual adds no overlapping year after the switch', (await call('POST', '/leave/accrual/run', O)).status < 300 && (await allocsOf()).length === before.length);
  ok('balances still read after the switch', (await call('GET', '/leave/balance', O)).status === 200);
  ok('switching to the same pattern again changes nothing', (await call('PUT', '/company/leave-year', O, { startMonth: 4 })).data?.changes === false);
}
const totpEnrol = await enrollTotp(O);
ok('TOTP enrolled in Supabase', totpEnrol.session.status === 200, totpEnrol.session);
ok('mfa sync turns on two-factor', (await call('POST', '/auth/mfa/sync', totpEnrol.session.accessToken)).data?.mfaEnabled === true);
const aal1 = await signIn(oliviaEmail, 'Secret123');
const needsMfa = await call('GET', '/auth/me', aal1.accessToken);
ok('password-only session refused once two-factor is on', needsMfa.status === 401 && needsMfa.data?.code === 'MFA_REQUIRED', needsMfa.data);
const aal2 = await verifyTotp(aal1.accessToken, totpEnrol.factorId, totpEnrol.secret);
ok('TOTP step-up session accepted', (await call('GET', '/auth/me', aal2.accessToken)).status === 200, aal2);
O = aal2.accessToken;

// ---- DPDP / privacy ----
const cons = await call('GET', '/privacy/consents', emp);
ok('consents: 4 purposes, none asked yet', cons.data?.purposes?.length === 4 && cons.data.purposes.every((p) => p.state === 'NOT_ASKED'), cons.data);
ok('privacy notice cannot be withdrawn', (await call('PUT', '/privacy/consents/PRIVACY_NOTICE', emp, { granted: false })).status === 400);
ok('unknown consent purpose rejected', (await call('PUT', '/privacy/consents/MARKETING', emp, { granted: true })).status === 400);
const ack = await call('PUT', '/privacy/consents/PRIVACY_NOTICE', emp, { granted: true });
ok('acknowledge notice', ack.data?.purposes?.find((p) => p.purpose === 'PRIVACY_NOTICE')?.state === 'GRANTED', ack.data);

// consent is enforced: withdrawn selfie/location are not stored (tenant B has no geo-fence)
await call('PUT', '/privacy/consents/SELFIE_AT_CHECKIN', O, { granted: false });
await call('PUT', '/privacy/consents/LOCATION_AT_CHECKIN', O, { granted: false });
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const pB = await call('POST', '/attendance/punch', O, { selfie: png, latitude: 12.9716, longitude: 77.5946 });
ok('punch succeeds after withdrawing consent', pB.data?.checkedIn === true, pB.data);
const exB = await call('GET', '/privacy/my-data', O);
ok('selfie + GPS were not stored', exB.data?.profile?.checkins?.length === 1 && exB.data.profile.checkins[0].selfieUrl === null && exB.data.profile.checkins[0].latitude === null, exB.data?.profile?.checkins);
ok('withdrawals recorded in ledger', exB.data?.consents?.filter((c) => c.granted === false).length === 2, exB.data?.consents);

// right of access
const mine = await call('GET', '/privacy/my-data', emp);
ok('my-data export is a download', /attachment/.test((await fetch(BASE + '/privacy/my-data', { headers: { authorization: `Bearer ${emp}` } })).headers.get('content-disposition') || ''));
ok('my-data has own identifiers in clear', mine.data?.profile?.employeeCode === 'EMP005' && mine.data.profile.panNumber === 'EESPS5005E', mine.data?.profile?.panNumber);
ok('my-data never leaks credentials', !/passwordHash|mfaSecret|tokenHash/.test(JSON.stringify(mine.data)));
const hrExport = await call('GET', `/privacy/export/${e5.id}`, hr);
ok('HR can export a person for an access request', hrExport.data?._meta?.employeeCode === 'EMP005' && hrExport.data.profile.salarySlips?.length > 0, hrExport.data?._meta);
ok('employee cannot export others', (await call('GET', `/privacy/export/${e5.id}`, emp)).status === 403);
ok('manager cannot export others', (await call('GET', `/privacy/export/${e5.id}`, mgr)).status === 403);
ok('tenant B cannot export tenant A person', (await call('GET', `/privacy/export/${e5.id}`, O)).status === 404);

// data-principal requests
const rq = await call('POST', '/privacy/requests', emp, { type: 'CORRECTION', details: 'My date of birth is recorded incorrectly, please fix it.' });
ok('create privacy request', rq.status === 201 && rq.data.status === 'OPEN' && new Date(rq.data.dueDate) > new Date(), rq.data);
ok('too-short request rejected', (await call('POST', '/privacy/requests', emp, { type: 'ACCESS', details: 'hi' })).status === 400);
ok('mine lists it', (await call('GET', '/privacy/requests/mine', emp)).data?.some((r) => r.id === rq.data.id));
ok('employee cannot list the queue', (await call('GET', '/privacy/requests', emp)).status === 403);
const queue = await call('GET', '/privacy/requests?status=OPEN', hr);
ok('HR sees queue with employee + overdue flag', queue.data?.some((r) => r.id === rq.data.id && r.employee?.employeeCode === 'EMP005' && r.overdue === false), queue.data);
ok('auditor can read the queue', (await call('GET', '/privacy/requests', aud)).status === 200);
ok('employee cannot resolve', (await call('PATCH', `/privacy/requests/${rq.data.id}`, emp, { status: 'COMPLETED', resolution: 'done' })).status === 403);
ok('closing needs a resolution note', (await call('PATCH', `/privacy/requests/${rq.data.id}`, hr, { status: 'COMPLETED' })).status === 400);
const rqDone = await call('PATCH', `/privacy/requests/${rq.data.id}`, hr, { status: 'COMPLETED', resolution: 'Corrected as per your Aadhaar proof.' });
ok('HR completes request', rqDone.data?.status === 'COMPLETED' && !!rqDone.data.resolvedAt, rqDone.data);
ok('closed request cannot be changed', (await call('PATCH', `/privacy/requests/${rq.data.id}`, hr, { status: 'OPEN' })).status === 400);
ok('employee notified of resolution', (await call('GET', '/notifications', emp)).data?.items?.some((n) => /privacy request/i.test(n.title)) ?? (await call('GET', '/notifications', emp)).data?.some?.((n) => /privacy request/i.test(n.title)));

// erasure (throw-away employee)
const er = await call('POST', '/employees', hr, { firstName: 'Erase', lastName: 'Me', email: 'erase.me@jantahr.com', gender: 'FEMALE', dateOfJoining: '2022-01-10', panNumber: 'ABCDE1234F', aadhaarNumber: '123412341234', phone: '9876500000', personalEmail: 'erase.me@gmail.example', currentAddress: '12 MG Road', bankName: 'HDFC', bankAccountNumber: '50100012345678', ifscCode: 'HDFC0000001', ctc: 900000, state: 'Karnataka' });
ok('erase target created', er.status === 201, er.data);
const erId = er.data.id ?? er.data.employee?.id;
const erCode = er.data.employeeCode ?? er.data.employee?.employeeCode;
ok('cannot erase an active employee', (await call('POST', `/privacy/erase/${erId}`, hr, { confirmEmployeeCode: erCode })).status === 400);
await call('POST', `/employees/${erId}/status`, hr, { status: 'LEFT' });
ok('wrong confirmation code refuses', (await call('POST', `/privacy/erase/${erId}`, hr, { confirmEmployeeCode: 'nope' })).status === 400);
ok('employee cannot erase', (await call('POST', `/privacy/erase/${erId}`, emp, { confirmEmployeeCode: erCode })).status === 403);
ok('tenant B cannot erase tenant A person', (await call('POST', `/privacy/erase/${erId}`, O, { confirmEmployeeCode: erCode })).status === 404);
const erRq = await call('POST', '/privacy/requests', emp, { type: 'ERASURE', details: 'Please erase my former colleague test record.' });
const eras = await call('POST', `/privacy/erase/${erId}`, hr, { confirmEmployeeCode: erCode, requestId: erRq.data.id });
ok('left employee is partially erased (statutory data kept)', eras.status === 201 && eras.data?.level === 'PARTIAL' && eras.data.retained.some((r) => /PAN/.test(r)), eras.data);
const erView = await call('GET', `/employees/${erId}`, hr);
ok('non-statutory PII gone, statutory kept', erView.data?.phone === null && erView.data.personalEmail === null && erView.data.currentAddress === null && erView.data.aadhaarNumber === null && erView.data.panNumber === 'ABCDE1234F' && erView.data.bankAccountNumber === '50100012345678', erView.data);
ok('erased employee cannot sign in', (await signIn('erase.me@jantahr.com', er.data.temporaryPassword)).status === 400);
const ret = await call('GET', '/privacy/retention', hr);
ok('retention report lists the erased leaver', ret.data?.employees?.some((e) => e.id === erId && !!e.erasedAt && e.plan.level === 'PARTIAL') && ret.data.retentionYears === 8, ret.data?.summary);
ok('auditor can view overview', (await call('GET', '/privacy/overview', aud)).data?.consents?.SELFIE_AT_CHECKIN?.WITHDRAWN >= 0);
ok('employee cannot view retention', (await call('GET', '/privacy/retention', emp)).status === 403);
ok('applicant anonymise validates months', (await call('POST', '/privacy/applicants/anonymise', hr, { olderThanMonths: 1 })).status === 400);
ok('applicant anonymise skips recent', (await call('POST', '/privacy/applicants/anonymise', hr, { olderThanMonths: 12 })).data?.anonymised === 0);
// the sweep covers every tenant, so a company's own Super Admin may not trigger it (platform operators only)
ok('housekeeping: platform operators only', (await call('POST', '/privacy/housekeeping/run', hr)).status === 403 && (await call('POST', '/privacy/housekeeping/run', A)).status === 403);

// breach register
const br = await call('POST', '/privacy/breaches', hr, { title: 'Misdirected payslip email', description: 'A batch of payslips was emailed to the wrong distribution list.', severity: 'HIGH', affectedCount: 12, dataCategories: 'Name, salary' });
ok('log breach', br.status === 201 && br.data.status === 'INVESTIGATING' && !!br.data.detectedAt, br.data);
ok('auditor reads breaches, cannot log', (await call('GET', '/privacy/breaches', aud)).status === 200 && (await call('POST', '/privacy/breaches', aud, { title: 'x', description: 'yyyyyyyyyyyy', severity: 'LOW' })).status === 403);
ok('employee cannot read breaches', (await call('GET', '/privacy/breaches', emp)).status === 403);
ok('cannot close before Board notified', (await call('PATCH', `/privacy/breaches/${br.data.id}`, hr, { status: 'CLOSED' })).status === 400);
ok('record Board notification', !!(await call('PATCH', `/privacy/breaches/${br.data.id}`, hr, { boardNotified: true, status: 'CONTAINED', containmentActions: 'Recalled emails.' })).data?.boardNotifiedAt);
const nb = await call('POST', `/privacy/breaches/${br.data.id}/notify-employees`, hr);
ok('notify employees flips status', nb.data?.status === 'NOTIFIED' && !!nb.data.principalsNotifiedAt, nb.data);
ok('employees received the notice', JSON.stringify((await call('GET', '/notifications', emp)).data).includes('data incident'));
ok('cannot notify twice', (await call('POST', `/privacy/breaches/${br.data.id}/notify-employees`, hr)).status === 400);
ok('close breach', (await call('PATCH', `/privacy/breaches/${br.data.id}`, hr, { status: 'CLOSED' })).data?.status === 'CLOSED');
ok('tenant B sees no breaches', (await call('GET', '/privacy/breaches', O)).data?.length === 0);

// ---- statutory compliance calendar ----
const cal = await call('GET', '/compliance/calendar', pay);
ok('compliance calendar returns dated items', Array.isArray(cal.data?.items) && cal.data.items.some((i) => i.category === 'WAGES') && cal.data.items.every((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.dueDate)), cal.data?.summary);
ok('paid months show as done', cal.data?.items?.some((i) => i.category === 'WAGES' && i.status === 'DONE'));
ok('seeded filings are done (nothing overdue)', cal.data?.summary?.OVERDUE === 0, cal.data?.items?.filter((i) => i.status === 'OVERDUE'));
const upcomingTds = cal.data.items.find((i) => i.key.startsWith('tds-') && i.status !== 'DONE');
ok('an upcoming TDS deposit exists', !!upcomingTds, cal.data.items.map((i) => i.key));
ok('mark TDS deposited', (await call('PUT', `/compliance/filings/${upcomingTds.key}`, pay, { reference: 'CIN12345' })).data?.reference === 'CIN12345');
ok('marked item is done', (await call('GET', '/compliance/calendar', pay)).data.items.find((i) => i.key === upcomingTds.key)?.status === 'DONE');
ok('wage items cannot be marked by hand', (await call('PUT', `/compliance/filings/wages-${cur.y}-${cur.m}`, pay, {})).status === 400);
ok('unmark filing', (await call('DELETE', `/compliance/filings/${upcomingTds.key}`, pay)).data?.ok === true);
ok('employee cannot see compliance', (await call('GET', '/compliance/calendar', emp)).status === 403);
ok('auditor reads but cannot mark', (await call('GET', '/compliance/calendar', aud)).status === 200 && (await call('PUT', `/compliance/filings/${upcomingTds.key}`, aud, {})).status === 403);
const ot = await call('GET', '/compliance/overtime', hr);
ok('overtime cap report (125 h/quarter)', ot.data?.cap === 125 && Array.isArray(ot.data.employees), ot.data);
ok('tenant B calendar has no tenant A exits', !(await call('GET', '/compliance/calendar', O)).data?.items?.some((i) => i.category === 'EXIT'));
const calB = (await call('GET', '/compliance/calendar', O)).data;
ok('a new company has nothing overdue from before it existed', calB.summary.OVERDUE === 0 && calB.items.length > 0, JSON.stringify(calB.summary));
const setupB = (await call('GET', '/company/setup-status', O)).data;
ok('setup status: new company still has steps to do', setupB.complete === false && setupB.steps.find((x) => x.key === 'employees')?.done === false && setupB.steps.find((x) => x.key === 'payroll')?.done === false, JSON.stringify(setupB.steps));

// ---- validation hardening ----
ok('mass-assignment stripped (companyId ignored)', (await call('POST', '/departments', hr, { name: 'Sneaky', companyId: 'other' })).data?.companyId === admin.user.company.id);
ok('validation error 400', (await call('POST', '/leave/applications', emp, { leaveTypeId: 1 })).status === 400);
ok('swagger docs', (await fetch(BASE + '/docs')).status === 200);

// bulk structure assignment keeps each person's tax regime (Vikram chose the old regime)
const vik = (await call('GET', '/employees?search=EMP005', pay)).data?.items?.[0];
const bulkFrom = (() => { const d = new Date(); d.setUTCMonth(d.getUTCMonth() + 2, 1); return d.toISOString().slice(0, 10); })();
const bulkRes = await call('POST', '/payroll/assignments/bulk', pay, { employeeIds: [vik.id], salaryStructureId: structs.data[0].id, fromDate: bulkFrom });
ok('bulk assign assigns', bulkRes.status === 201 && bulkRes.data.assigned === 1, bulkRes.data);
const vikAssign = (await call('GET', `/payroll/assignments?employeeId=${vik.id}`, pay)).data?.find((a) => a.fromDate.slice(0, 10) === bulkFrom);
ok('bulk assign keeps the old tax regime', vikAssign?.taxRegime === 'OLD', vikAssign);

// every notification opens a page that exists (old /ess and /admin routes are gone)
const links = [];
for (const t of [emp, mgr, hr]) { const d = (await call('GET', '/notifications', t)).data; for (const n of d?.items ?? d ?? []) if (n.link) links.push(n.link); }
ok('notification links point at current pages', links.length > 0 && !links.some((l) => /^\/(ess|admin)\//.test(l)), [...new Set(links)]);

// ---- Settings > Modules: the Super Admin switches modules off; nothing else can, and nothing is deleted ----
ok('admins can read the module switches', (await call('GET', '/company/modules', hr)).status === 200);
ok('only the Super Admin can switch modules', (await call('PUT', '/company/modules', hr, { disabled: ['recruitment'] })).status === 403);
ok('mandatory modules cannot be switched off', (await call('PUT', '/company/modules', A, { disabled: ['leave'] })).status === 400);
const modOff = await call('PUT', '/company/modules', A, { disabled: ['attendance', 'recruitment'] });
const modState = Object.fromEntries((modOff.data?.modules ?? []).map((m) => [m.key, m.enabled]));
ok('switching attendance off also switches biometric off', modOff.status === 200 && modState.attendance === false && modState.biometric === false && modState.payroll === true, modOff.data);
const meOff = (await call('GET', '/auth/me', emp)).data;
ok('the profile lists switched-off modules for the apps', meOff?.disabledModules?.join() === 'attendance,recruitment,biometric', meOff?.disabledModules);
const offAtt = await call('GET', '/attendance/status', emp);
ok('a switched-off module answers 403 MODULE_OFF, not an upgrade prompt', offAtt.status === 403 && offAtt.data?.code === 'MODULE_OFF', offAtt.data);
ok('recruitment API and the public careers page close with it', (await call('GET', '/recruitment/jobs', hr)).status === 403 && (await call('GET', `/public/careers/company/${cid}`, null)).status === 404);
ok('leave keeps working with attendance off', (await call('GET', '/leave/balance', emp)).status === 200);
const mgrHome = (await call('GET', '/reports/dashboard/ess', mgr)).data;
ok('switched-off modules count nothing in the approval badge', mgrHome?.pendingApprovals?.attendance === 0 && mgrHome?.pendingApprovals?.total === mgrHome?.pendingApprovals?.leave + mgrHome?.pendingApprovals?.expenses, mgrHome?.pendingApprovals);
ok('the manager team view stops counting attendance requests', (await call('GET', '/reports/dashboard/manager', mgr)).data?.pending?.attendanceRequests === 0);
const modOn = await call('PUT', '/company/modules', A, { disabled: [] });
ok('switching back on restores everything as it was', modOn.status === 200 && (await call('GET', '/attendance/status', emp)).status === 200 && (await call('GET', '/recruitment/jobs', hr)).data?.length === jobs.data.length);

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
