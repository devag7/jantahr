// Every file the app hands out, checked as the role that downloads it: status, content type, file name and the first
// bytes (a PDF starts with %PDF and ends with %%EOF, a CSV has a header row and the expected columns).
// Requires a seeded DB and the API (API=http://localhost:3002 node test/downloads-smoke.mjs); run after api-smoke or alone.
// Never point it at production: it signs in with the seed's demo logins and creates records.
import { signIn } from './support/supabase-auth.mjs';

const BASE = process.env.API || 'http://localhost:3010';
const OUT = process.env.DOWNLOADS_DIR; // optional: keep the files to open them
let failures = 0, passes = 0;
const ok = (name, cond, extra) => { if (cond) { passes++; console.log(`  ✓ ${name}`); } else { failures++; console.log(`  ✗ ${name}`, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ''); } };

async function call(method, path, token, body) {
  const res = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  const ct = res.headers.get('content-type') || '';
  return { status: res.status, data: ct.includes('json') ? await res.json().catch(() => null) : await res.text() };
}
async function fetchFile(path, token) {
  const res = await fetch(BASE + path, { headers: { authorization: `Bearer ${token}` } });
  const buf = Buffer.from(await res.arrayBuffer());
  const cd = res.headers.get('content-disposition') || '';
  const name = /filename="?([^";]+)"?/.exec(cd)?.[1] || '';
  if (OUT && res.status === 200 && name) { const fs = await import('node:fs'); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${name}`, buf); }
  return { status: res.status, ct: res.headers.get('content-type') || '', name, buf };
}
const isPdf = (f) => f.status === 200 && f.ct.includes('application/pdf') && f.buf.subarray(0, 5).toString() === '%PDF-' && f.buf.subarray(-8).toString().includes('%%EOF');
const csvHas = (f, cols) => {
  const head = f.buf.toString('utf8').replace(/^﻿/, '').split(/\r?\n/)[0] || '';
  return f.status === 200 && /text\/csv/.test(f.ct) && cols.every((c) => head.toLowerCase().includes(c.toLowerCase()));
};
const rows = (f) => f.buf.toString('utf8').trim().split(/\r?\n/).length - 1;
const pdfFile = async (name, path, token) => { const f = await fetchFile(path, token); ok(`${name}: PDF opens (${f.buf.length} bytes, ${f.name})`, isPdf(f) && /\.pdf$/.test(f.name), { status: f.status, ct: f.ct, body: f.buf.subarray(0, 200).toString() }); return f; };

const login = async (email, pw) => (await signIn(email, pw)).accessToken;
const A = await login('admin@jantahr.com', 'Admin@123');
const hr = await login('hr@jantahr.com', 'Demo@1234');
const pay = await login('payroll@jantahr.com', 'Demo@1234');
const emp = await login('employee@jantahr.com', 'Demo@1234');
const aud = await login('auditor@jantahr.com', 'Demo@1234');
ok('all logins', [A, hr, pay, emp, aud].every(Boolean));

const istNow = new Date(Date.now() + 5.5 * 3600e3);
const lastM = istNow.getUTCMonth() === 0 ? { y: istNow.getUTCFullYear() - 1, m: 12 } : { y: istNow.getUTCFullYear(), m: istNow.getUTCMonth() };
const fy = lastM.m >= 4 ? lastM.y : lastM.y - 1;
const q = `month=${lastM.m}&year=${lastM.y}`;

// ---- payslips and tax statement (employee self-service and payroll admin) ----
const mine = await call('GET', '/payroll/payslips/me', emp);
ok('employee sees own payslips', Array.isArray(mine.data) && mine.data.length > 0, mine);
if (mine.data?.length) {
  await pdfFile('payslip (employee)', `/payroll/payslips/${mine.data[0].id}/pdf`, emp);
  await pdfFile('payslip (payroll admin)', `/payroll/payslips/${mine.data[0].id}/pdf`, pay);
  ok('auditor cannot read someone else\'s payslip (salary privacy)', (await fetchFile(`/payroll/payslips/${mine.data[0].id}/pdf`, aud)).status === 403);
}

// ---- company logo: printed on payslips once uploaded; a bad file is refused; removing it restores the plain header ----
{
  const { deflateSync } = await import('node:zlib');
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]); const s = Buffer.alloc(4); s.writeUInt32BE(crc(b)); return Buffer.concat([l, b, s]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.alloc(14))), chunk('IEND', Buffer.alloc(0))]);
  ok('logo upload refuses a non-image', (await call('PUT', '/company/logo', A, { dataUrl: `data:image/png;base64,${Buffer.from('not a png').toString('base64')}` })).status === 400);
  ok('employee cannot change the company logo', (await call('PUT', '/company/logo', emp, { dataUrl: `data:image/png;base64,${png.toString('base64')}` })).status === 403);
  const up = await call('PUT', '/company/logo', A, { dataUrl: `data:image/png;base64,${png.toString('base64')}` });
  ok('admin uploads a PNG logo', up.status === 200 && !!up.data?.logo, up);
  const shown = await fetchFile('/company/logo', emp);
  ok('signed-in staff can view the logo', shown.status === 200 && shown.buf.subarray(1, 4).toString() === 'PNG', { status: shown.status });
  if (mine.data?.length) {
    const f = await pdfFile('payslip with logo', `/payroll/payslips/${mine.data[0].id}/pdf`, emp);
    ok('payslip carries the logo image', f.buf.toString('latin1').includes('/Subtype /Image'));
  }
  ok('admin removes the logo', (await call('DELETE', '/company/logo', A)).status === 200 && (await fetchFile('/company/logo', emp)).status === 404);
}
const empMe = { employeeId: (await call('GET', '/auth/me', emp)).data?.employee?.id };
await pdfFile('tax statement (employee)', `/payroll/tax/form16?fy=${fy}`, emp);
ok('employee cannot fetch another person\'s tax statement', (await fetchFile(`/payroll/tax/form16?fy=${fy}&employeeId=not-mine`, emp)).status === 400);
if (empMe?.employeeId) await pdfFile('tax statement (payroll admin for an employee)', `/payroll/tax/form16?fy=${fy}&employeeId=${empMe.employeeId}`, pay);

// ---- statutory and bank files ----
const ecr = await fetchFile(`/payroll/reports/ecr?${q}`, pay);
ok(`EPF ECR text (${ecr.name}, ${ecr.buf.length} bytes)`, ecr.status === 200 && /text\/plain/.test(ecr.ct) && ecr.buf.toString().includes('#~#'), { status: ecr.status, body: ecr.buf.subarray(0, 120).toString() });
for (const [name, path, cols, tok] of [
  ['ESI contribution CSV', `/payroll/reports/esi?${q}`, [], pay],
  ['Professional tax CSV', `/payroll/reports/pt?${q}`, [], pay],
  ['Bank advice CSV', `/payroll/reports/bank-advice?${q}`, [], pay],
  ['Salary register CSV', `/payroll/reports/register?${q}`, ['employee'], aud],
  ['24Q / quarterly TDS CSV', `/payroll/reports/24q?fy=${fy}&quarter=${[4, 4, 4, 1, 1, 1, 2, 2, 2, 3, 3, 3][lastM.m - 1]}`, ['pan', 'tax_deducted'], pay],
  ['Bonus CSV', `/payroll/reports/bonus?fy=${fy}&rate=8.33`, ['bonus_amount'], pay],
]) {
  const f = await fetchFile(path, tok);
  ok(`${name} (${f.name}, ${rows(f)} rows)`, csvHas(f, cols) && rows(f) >= 1 && /\.csv$/.test(f.name), { status: f.status, ct: f.ct, body: f.buf.subarray(0, 160).toString() });
}
ok('employee is refused the bank advice', (await fetchFile(`/payroll/reports/bank-advice?${q}`, emp)).status === 403);

// ---- MIS and custom reports ----
const cat = await call('GET', '/reports/mis', hr);
ok('MIS catalogue', Array.isArray(cat.data) && cat.data.length > 0, cat);
for (const r of cat.data || []) {
  const f = await fetchFile(`/reports/mis/${r.key}?format=csv&${q}&from=${lastM.y}-${String(lastM.m).padStart(2, '0')}-01&to=${istNow.toISOString().slice(0, 10)}`, hr);
  ok(`MIS ${r.key} CSV (${rows(f)} rows)`, f.status === 200 && /text\/csv/.test(f.ct) && f.buf.length > 0, { status: f.status, body: f.buf.subarray(0, 160).toString() });
}
const custom = await call('GET', '/reports/custom/catalog', hr);
const ent = Array.isArray(custom.data) ? custom.data[0] : custom.data && Object.values(custom.data)[0];
if (ent?.entity || ent?.key) {
  const e = ent.entity || ent.key;
  const cols = (ent.columns || ent.fields || []).slice(0, 3).map((c) => c.key || c);
  const res = await fetch(`${BASE}/reports/custom`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${hr}` }, body: JSON.stringify({ entity: e, columns: cols, format: 'csv' }) });
  ok(`custom report ${e} CSV`, res.status === 200 || res.status === 201, { status: res.status, body: (await res.text()).slice(0, 200) });
}

// ---- documents: upload a PDF to an employee, download it back byte for byte ----
const emps = (await call('GET', '/employees?limit=5', hr)).data;
const someone = (emps?.items || [])[0];
const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
if (someone?.id) {
  const fd = new FormData();
  fd.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'offer-letter.pdf');
  fd.append('documentType', 'OFFER_LETTER');
  fd.append('documentName', 'Offer letter');
  const up = await fetch(`${BASE}/employees/${someone.id}/documents`, { method: 'POST', headers: { authorization: `Bearer ${hr}` }, body: fd });
  const doc = await up.json().catch(() => null);
  ok('HR uploads an employee document', up.status === 201 && doc?.id, doc);
  if (doc?.id) {
    const f = await fetchFile(`/employees/documents/${doc.id}/download`, hr);
    ok('document downloads byte for byte', f.status === 200 && f.buf.equals(pdfBytes), { status: f.status, len: f.buf.length });
    // delete moves it to the bin: gone from the list, listed in HR's bin, restorable, and the file is still there
    ok('deleting a document moves it to the bin', (await call('DELETE', `/employees/documents/${doc.id}`, hr)).status === 200);
    const listed = (await call('GET', `/employees/${someone.id}/documents`, hr)).data || [];
    const binned = (await call('GET', `/employees/${someone.id}/documents/deleted`, hr)).data || [];
    ok('a binned document leaves the list and appears in the bin', !listed.some((d) => d.id === doc.id) && binned.some((d) => d.id === doc.id && d.deletedAt), { listed: listed.length, binned: binned.length });
    ok('HR restores it from the bin', (await call('POST', `/employees/documents/${doc.id}/restore`, hr)).status < 300 && ((await call('GET', `/employees/${someone.id}/documents`, hr)).data || []).some((d) => d.id === doc.id));
    const again = await fetchFile(`/employees/documents/${doc.id}/download`, hr);
    ok('the restored document still downloads byte for byte', again.status === 200 && again.buf.equals(pdfBytes), { status: again.status });
  }
}

// ---- expense receipt: upload, attach to a claim, download ----
const rfd = new FormData();
rfd.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'cab-receipt.pdf');
const rup = await fetch(`${BASE}/expenses/receipts`, { method: 'POST', headers: { authorization: `Bearer ${emp}` }, body: rfd });
const receipt = await rup.json().catch(() => null);
receipt.key = receipt?.receiptUrl;
ok('employee uploads a receipt', rup.status === 201 && !!receipt?.key, receipt);
if (receipt?.key) {
  // a receipt is readable once it is on a claim (the form uploads first, then saves the claim)
  const claim = await call('POST', '/expenses/claims', emp, { title: 'Cab to client', items: [{ expenseDate: istNow.toISOString().slice(0, 10), category: 'Travel', amount: 420, receiptUrl: receipt.key }] });
  ok('claim saved with the receipt', claim.status === 201, claim.data);
  const f =await fetchFile(`/expenses/receipts/download?key=${encodeURIComponent(receipt.key)}`, emp);
  ok('receipt downloads byte for byte', f.status === 200 && f.buf.equals(pdfBytes), { status: f.status, len: f.buf.length });
  ok('another employee cannot read it', (await fetchFile(`/expenses/receipts/download?key=${encodeURIComponent(receipt.key)}`, aud)).status >= 400);
}

// ---- relieving and experience letters: finish the seed's resignation (clearances, F&F) and issue both ----
const seps = (await call('GET', '/lifecycle/separations', hr)).data || [];
const sep = seps[0];
if (sep) {
  if (sep.status === 'PENDING') await call('POST', `/lifecycle/separations/${sep.id}/approve`, hr, {});
  const full = (await call('GET', `/lifecycle/separations/${sep.id}`, hr)).data;
  for (const c of full?.clearances || []) if (c.status === 'PENDING') await call('PATCH', `/lifecycle/clearances/${c.id}`, hr, { status: 'CLEARED' });
  if (!full?.fnfSettlement) await call('POST', `/lifecycle/separations/${sep.id}/fnf`, pay, {});
  if (full?.fnfSettlement?.status !== 'APPROVED') {
    const r = await call('POST', `/lifecycle/separations/${sep.id}/fnf/approve`, pay);
    ok('F&F approves once clearances are done', r.status === 201, r.data);
  }
  await pdfFile('relieving letter', `/lifecycle/separations/${sep.id}/letter?type=relieving`, hr);
  await pdfFile('experience certificate', `/lifecycle/separations/${sep.id}/letter?type=experience`, hr);
}

// ---- privacy (DPDP): my data, and HR's export for an employee ----
const my = await fetchFile('/privacy/my-data', emp);
ok(`my personal data JSON (${my.name})`, my.status === 200 && /json/.test(my.ct) && !!JSON.parse(my.buf.toString())?._meta, { status: my.status });
if (empMe?.employeeId) {
  const ex = await fetchFile(`/privacy/export/${empMe.employeeId}`, hr);
  ok(`HR data export JSON (${ex.name})`, ex.status === 200 && /json/.test(ex.ct) && /\.json$/.test(ex.name), { status: ex.status });
}

// ---- recruitment: a resume, when the seed has one on file ----
const applicants = (await call('GET', '/recruitment/applicants', hr)).data || [];
const withResume = applicants.find((a) => a.resumeUrl || a.resumeKey);
if (withResume) {
  const f = await fetchFile(`/recruitment/applicants/${withResume.id}/resume`, hr);
  ok('applicant resume downloads', f.status === 200 && f.buf.length > 0, { status: f.status });
} else console.log('  - no applicant with a resume in the seed; resume download not exercised');

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
