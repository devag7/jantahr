// Signs in as each demo role and opens every signed-in screen, reporting per page: console errors, uncaught errors,
// API calls that failed (5xx, or 4xx other than an expected 403), and error text on screen. Then clicks a few download
// buttons and checks a file arrives. For a local stack only (seeded demo company):
//   WEB=http://localhost:3000 API=http://localhost:3002 OUT=/tmp/role-walk node scripts/role-walk.mjs
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const WEB = process.env.WEB || 'http://localhost:3000';
const API = process.env.API || 'http://localhost:3002';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = path.resolve(process.env.OUT || 'role-walk');
fs.mkdirSync(OUT, { recursive: true });

const ONLY_ROLE = process.env.ROLE;
const ROLES = [
  ['admin', 'admin@jantahr.com', process.env.ADMIN_PASSWORD || 'Admin@123'],
  ['hr', 'hr@jantahr.com', process.env.DEMO_PASSWORD || 'Demo@1234'],
  ['payroll', 'payroll@jantahr.com', process.env.DEMO_PASSWORD || 'Demo@1234'],
  ['manager', 'manager@jantahr.com', process.env.DEMO_PASSWORD || 'Demo@1234'],
  ['employee', 'employee@jantahr.com', process.env.DEMO_PASSWORD || 'Demo@1234'],
  ['auditor', 'auditor@jantahr.com', process.env.DEMO_PASSWORD || 'Demo@1234'],
];
const ME = ['/dashboard', '/approvals', '/directory', '/org-chart', '/team', '/me/profile', '/me/attendance', '/me/leave', '/me/payslips', '/me/tax', '/me/expenses', '/me/helpdesk', '/me/performance', '/me/policies', '/me/privacy', '/change-password'];
const HR = ['/hr/employees', '/hr/employees/new', '/hr/attendance', '/hr/leave', '/hr/payroll', '/hr/payroll/setup', '/hr/payroll/statutory', '/hr/compliance', '/hr/lifecycle', '/hr/performance', '/hr/recruitment', '/hr/reports', '/hr/insights', '/hr/privacy', '/hr/settings', '/hr/settings/greythr', '/hr/billing'];
const ERROR_TEXT = /something went wrong|application error|unhandled runtime error|internal server error|failed to load/i;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
const report = [];
let problems = 0;

for (const [role, email, password] of ROLES.filter(([r]) => !ONLY_ROLE || r === ONLY_ROLE)) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem('jantahr:tour:off', '1'); } catch { /* opaque origin */ } });
  let errors = [];
  // the GoTrue test double has no Realtime socket, and a 403 on a page outside the role's menu is the API doing its job
  const noise = /realtime\/v1\/websocket|status of 403/;
  page.on('console', (m) => { if (m.type() === 'error' && !noise.test(m.text())) errors.push(m.text().slice(0, 240)); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 240)}`));
  page.on('response', (r) => {
    const u = r.url();
    if (!u.startsWith(API)) return;
    const s = r.status();
    if (s >= 500 || (s >= 400 && s !== 401 && s !== 403 && s !== 404)) errors.push(`API ${s} ${r.request().method()} ${u.slice(API.length, API.length + 120)}`);
    if (s === 404 && !/\/(avatar|photo|logo)/.test(u)) errors.push(`API 404 ${r.request().method()} ${u.slice(API.length, API.length + 120)}`);
  });

  await page.goto(`${WEB}/login`, { waitUntil: 'networkidle2' });
  await page.type('#email', email);
  await page.type('#password', password);
  await page.click('form button[type=submit]');
  try { await page.waitForFunction(() => !location.pathname.startsWith('/login'), { timeout: 60000 }); } catch { report.push({ role, page: '/login', errors: ['sign-in did not finish'] }); problems++; continue; }

  for (const route of [...ME, ...HR]) {
    errors = [];
    await page.goto(`${WEB}${route}`, { waitUntil: 'networkidle2', timeout: 90000 }).catch((e) => errors.push(`goto: ${e.message}`));
    await new Promise((r) => setTimeout(r, 400));
    const landed = new URL(page.url()).pathname;
    const text = await page.evaluate(() => document.body.innerText.slice(0, 20000));
    const shown = ERROR_TEXT.exec(text)?.[0];
    if (shown) errors.push(`on screen: "${shown}"`);
    const entry = { role, page: route, landed: landed === route ? undefined : landed, errors: [...new Set(errors)] };
    if (entry.errors.length) problems++;
    report.push(entry);
    console.log(`${entry.errors.length ? '✗' : '✓'} ${role.padEnd(8)} ${route}${entry.landed ? ` -> ${entry.landed}` : ''}${entry.errors.length ? `\n    ${entry.errors.join('\n    ')}` : ''}`);
  }

  // a download as a person would make it: the first payslip's download button
  if (role === 'employee') {
    const dir = path.join(OUT, `downloads-${role}`);
    fs.mkdirSync(dir, { recursive: true });
    const cdp = await browser.target().createCDPSession();
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, browserContextId: context.id, eventsEnabled: true });
    const clickText = (re) => page.evaluate((src) => {
      const r = new RegExp(src, 'i');
      const b = [...document.querySelectorAll('button, a, [role=button], tr')].find((el) => r.test((el.textContent || '').trim()));
      if (b) b.click();
      return !!b;
    }, re.source);
    const waitFile = async (before) => {
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const f = fs.readdirSync(dir).filter((n) => !n.endsWith('.crdownload') && !before.includes(n));
        if (f.length) return f[0];
      }
      return null;
    };
    const isPdf = (f) => !!f && fs.readFileSync(path.join(dir, f)).subarray(0, 5).toString() === '%PDF-';
    await page.goto(`${WEB}/me/payslips`, { waitUntil: 'networkidle2' });
    let before = fs.readdirSync(dir);
    const tax = (await clickText(/^Tax statement$/)) ? await waitFile(before) : null;
    console.log(`${isPdf(tax) ? '✓' : '✗'} employee: Tax statement button -> ${tax ?? 'no file'}`);
    // a payslip opens in a panel with its own Download PDF button
    await page.evaluate(() => { const b = [...document.querySelectorAll('main button')].find((el) => /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}/.test(el.textContent || '')); b?.click(); });
    await new Promise((r) => setTimeout(r, 1500));
    before = fs.readdirSync(dir);
    const slip = (await clickText(/^Download PDF$/)) ? await waitFile(before) : null;
    console.log(`${isPdf(slip) ? '✓' : '✗'} employee: payslip Download PDF button -> ${slip ?? 'no file'}`);
    const okPdf = isPdf(tax) && isPdf(slip);
    if (!okPdf) problems++;
  }
  await context.close();
}

fs.writeFileSync(path.join(OUT, 'role-walk.json'), JSON.stringify(report, null, 2));
await browser.close();
console.log(`\n${report.length} page visits, ${problems} with problems`);
process.exit(problems ? 1 : 0);
