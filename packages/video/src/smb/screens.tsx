/**
 * JantaHR's real screens, rebuilt from the app's own layouts (packages/frontend hr/payroll and hr/compliance,
 * packages/mobile payslip, notifications and approvals) with the demo shop's figures, so a viewer who signs up
 * recognises every screen while every number still adds up.
 */
import React from 'react';
import { C, FONT, tween } from '../theme';
import { Mark } from '../ui';
import { COMPANY, LEAVE, MONTH, ROWS, RUN, SLIP, inr } from './data';

// ---------------------------------------------------------------------------------------------------------------
// web

/** A browser window. Children are laid out in a vw x vh page, scaled to the window's width `w`. */
export const WebFrame: React.FC<{ w: number; vw?: number; vh?: number; children: React.ReactNode; style?: React.CSSProperties; url?: string }> = ({ w, vw = 1600, vh = 1000, children, style, url = 'jantahr.devshipit.com/hr/payroll' }) => {
  const s = w / vw;
  const bar = 54 * s;
  return (
    <div style={{ width: w, height: vh * s + bar, borderRadius: 22 * s, overflow: 'hidden', background: '#fff', boxShadow: `0 ${50 * s}px ${140 * s}px rgba(5,10,40,0.35), 0 0 0 ${2 * s}px rgba(255,255,255,0.08)`, ...style }}>
      <div style={{ height: bar, background: '#EEF1F7', display: 'flex', alignItems: 'center', gap: 10 * s, paddingLeft: 22 * s }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ width: 13 * s, height: 13 * s, borderRadius: 99, background: '#D3D8E6' }} />)}
        <div style={{ marginLeft: 30 * s, height: 32 * s, width: 520 * s, borderRadius: 99, background: '#fff', display: 'flex', alignItems: 'center', paddingLeft: 18 * s, fontFamily: FONT, fontSize: 16 * s, color: C.secondary }}>{url}</div>
      </div>
      <div style={{ position: 'relative', width: w, height: vh * s, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: vw, height: vh, scale: String(s), transformOrigin: '0 0', fontFamily: FONT, color: C.ink, background: '#fff' }}>{children}</div>
      </div>
    </div>
  );
};

const Nav: React.FC<{ active: string }> = ({ active }) => (
  <div style={{ height: 64, background: '#0B0B0F', display: 'flex', alignItems: 'center', padding: '0 28px', gap: 30, color: '#C9CDD8', fontSize: 17, overflow: 'hidden', whiteSpace: 'nowrap' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#fff', fontWeight: 600, fontSize: 21, marginRight: 40 }}>
      <div style={{ width: 32, height: 32, borderRadius: 8, background: C.cobalt, display: 'grid', placeItems: 'center' }}><Mark size={24} /></div>JantaHR
    </div>
    {['Home', 'My work', 'Company', 'Team', 'People', 'Payroll', 'Insights', 'Admin'].map((l) => <span key={l} style={{ color: l === active ? '#fff' : undefined, fontWeight: l === active ? 600 : 400 }}>{l}</span>)}
    <div style={{ marginLeft: 'auto', width: 34, height: 34, borderRadius: 99, background: '#E8EEFF', color: C.deep, display: 'grid', placeItems: 'center', fontSize: 14, fontWeight: 600 }}>VS</div>
  </div>
);

const SubNav: React.FC<{ active: string }> = ({ active }) => (
  <div style={{ height: 66, display: 'flex', alignItems: 'center', padding: '0 34px', borderBottom: `1px solid ${C.border}` }}>
    <span style={{ fontSize: 26, fontWeight: 600 }}>Payroll</span>
    <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, fontSize: 17 }}>
      {['Runs', 'Salary setup', 'Statutory', 'Compliance'].map((l) => <span key={l} style={{ padding: '7px 16px', borderRadius: 99, border: l === active ? `1.5px solid ${C.border}` : '1.5px solid transparent', fontWeight: l === active ? 600 : 400, color: l === active ? C.ink : C.secondary }}>{l}</span>)}
    </div>
  </div>
);

const Step: React.FC<{ label: string; done: number }> = ({ label, done }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 19, fontWeight: 600, color: done > 0.5 ? C.ink : C.tertiary }}>
    <svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 12.5 L9.5 18 L20 6" fill="none" stroke={done > 0.5 ? C.success : '#C9CEDC'} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="26" strokeDashoffset={26 * (1 - done)} /></svg>{label}
  </div>
);

const Stat: React.FC<{ label: string; value: string; note?: string; tone?: string }> = ({ label, value, note, tone = C.ink }) => (
  <div style={{ flex: 1, border: `1.5px solid ${C.border}`, borderRadius: 16, padding: '20px 24px' }}>
    <div style={{ fontSize: 17, color: C.secondary }}>{label}</div>
    <div style={{ fontSize: 36, fontWeight: 600, color: tone, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    {note && <div style={{ fontSize: 14, color: C.tertiary, marginTop: 2 }}>{note}</div>}
  </div>
);

/**
 * Payroll run page. `generated` (0..1) fills the figures as the run is worked out; `approved` and `paid` tick the
 * steps; `button` is the action shown in the header: Run payroll, Approve payroll or none.
 */
export const PayrollPage: React.FC<{ frame: number; generatedAt: number; approvedAt?: number; button: 'run' | 'approve' | 'none'; highlight?: number }> = ({ frame, generatedAt, approvedAt = 1e9, button, highlight = -1 }) => {
  const g = tween(frame, generatedAt, generatedAt + 24);
  const show = (n: number, i = 0) => (g <= 0 ? '–' : inr(n * tween(frame, generatedAt + i * 1.2, generatedAt + 16 + i * 1.2)));
  const cols = ['Employee', 'Paid days', 'Gross', 'PF', 'ESI', 'PT', 'TDS', 'Net pay'];
  const widths = [330, 130, 170, 140, 120, 110, 150, 190];
  return (
    <div>
      <Nav active="Payroll" />
      <SubNav active="Runs" />
      <div style={{ padding: '26px 34px 0' }}>
        <div style={{ fontSize: 16, color: C.secondary }}>← All runs</div>
        <div style={{ display: 'flex', alignItems: 'flex-end', marginTop: 14 }}>
          <div>
            <div style={{ fontSize: 44, fontWeight: 600, letterSpacing: '-0.02em' }}>Dec 2026 payroll</div>
            <div style={{ fontSize: 18, color: C.secondary, marginTop: 4 }}>{COMPANY} · 12 employees</div>
          </div>
          {button !== 'none' && (
            <div style={{ marginLeft: 'auto', height: 52, padding: '0 28px', borderRadius: 12, background: C.cobalt, color: '#fff', fontSize: 19, fontWeight: 600, display: 'grid', placeItems: 'center' }}>
              {button === 'run' ? 'Run payroll' : 'Approve payroll'}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 46, margin: '22px 0' }}>
          <Step label="Generated" done={g} />
          <Step label="Approved" done={tween(frame, approvedAt, approvedAt + 10)} />
          <Step label="Paid" done={0} />
        </div>
        <div style={{ display: 'flex', gap: 18 }}>
          <Stat label="Gross pay" value={show(RUN.gross)} />
          <Stat label="Deductions" value={show(RUN.pf + RUN.esi + RUN.pt + RUN.tds)} />
          <Stat label="Net pay" value={show(RUN.net)} tone={g > 0.98 ? C.success : C.ink} />
          <Stat label="Employees" value="12" note="31 paid days each" />
        </div>
        <div style={{ marginTop: 20, border: `1.5px solid ${C.border}`, borderRadius: 16, overflow: 'hidden' }}>
          <div style={{ display: 'flex', fontSize: 15, color: C.secondary, padding: '14px 20px', borderBottom: `1.5px solid ${C.border}` }}>
            {cols.map((c, i) => <div key={c} style={{ width: widths[i], textAlign: i === 0 ? 'left' : 'right' }}>{c}</div>)}
          </div>
          {ROWS.slice(0, 7).map((r, i) => (
            <div key={r.name} style={{ display: 'flex', alignItems: 'center', fontSize: 18, padding: '12px 20px', borderBottom: `1px solid ${C.border}`, background: i === highlight ? 'rgba(35,80,232,0.07)' : 'transparent', fontVariantNumeric: 'tabular-nums' }}>
              <div style={{ width: widths[0] }}><div style={{ fontWeight: 600 }}>{r.name}</div><div style={{ fontSize: 13, color: C.tertiary }}>EMP{String(i + 1).padStart(3, '0')}</div></div>
              <div style={{ width: widths[1], textAlign: 'right' }}>31</div>
              <div style={{ width: widths[2], textAlign: 'right' }}>{inr(r.gross)}</div>
              {[r.pf, r.esi, r.pt, r.tds].map((v, j) => <div key={j} style={{ width: widths[3 + j], textAlign: 'right', opacity: g }}>{g <= 0 ? '' : v ? inr(v) : '-'}</div>)}
              <div style={{ width: widths[7], textAlign: 'right', fontWeight: 600, opacity: g }}>{g <= 0 ? '' : inr(r.net)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/** One deadline row on the Compliance page; `done` (0..1) turns it from its open state to Done. */
export type DueRow = { date: string; title: string; law: string; area: string; auto?: boolean; doneOn: string; reference?: string };
export const DUE: DueRow[] = [
  { date: '07 Jan', title: 'Pay Dec 2026 salaries', law: 'Code on Wages s.17(1): before the 7th', area: 'Wages', auto: true, doneOn: '31 Dec' },
  { date: '07 Jan', title: 'Deposit TDS on Dec 2026 salaries', law: 'Income-tax: by the 7th (March: 30 April)', area: 'Income tax', doneOn: '5 Jan', reference: 'Challan 00412' },
  { date: '15 Jan', title: 'File EPF ECR & pay contributions for Dec 2026', law: 'EPF scheme: 15th of next month', area: 'EPF', doneOn: '9 Jan' },
  { date: '15 Jan', title: 'Pay ESI contributions for Dec 2026', law: 'ESI: 15th of next month', area: 'ESI', doneOn: '9 Jan' },
];

export const CompliancePage: React.FC<{ frame: number; doneAt: number[]; pressAt?: number[]; compact?: boolean }> = ({ frame, doneAt, pressAt = [], compact }) => {
  const done = doneAt.map((a) => tween(frame, a, a + 10));
  const n = done.filter((d) => d > 0.5).length;
  const widths = compact ? [100, 450, 0, 170, 130] : [140, 700, 180, 260, 200];
  return (
    <div>
      <Nav active="Payroll" />
      <SubNav active="Compliance" />
      <div style={{ padding: '28px 34px 0' }}>
        <div style={{ fontSize: 44, fontWeight: 600, letterSpacing: '-0.02em' }}>Compliance</div>
        <div style={{ fontSize: 18, color: C.secondary, marginTop: 6 }}>Statutory deadlines for wages, TDS, EPF, ESI, returns, exits and data protection.</div>
        <div style={{ display: 'flex', gap: 18, margin: '24px 0' }}>
          <Stat label="Overdue" value="0" />
          <Stat label="Due in 7 days" value={String(Math.max(0, 2 - done.slice(0, 2).filter((d) => d > 0.5).length))} />
          <Stat label="Upcoming" value={String(Math.max(0, 2 - done.slice(2).filter((d) => d > 0.5).length))} />
          <Stat label="Done" value={String(5 + n)} tone={n ? C.success : C.ink} />
        </div>
        <div style={{ border: `1.5px solid ${C.border}`, borderRadius: 16, overflow: 'hidden' }}>
          <div style={{ display: 'flex', fontSize: 15, color: C.secondary, padding: '14px 20px', borderBottom: `1.5px solid ${C.border}` }}>
            {['Due date', 'Obligation', 'Area', 'Status', ''].map((c, i) => widths[i] ? <div key={i} style={{ width: widths[i] }}>{c}</div> : null)}
          </div>
          {DUE.map((r, i) => {
            const d = done[i];
            const press = pressAt[i] !== undefined ? tween(frame, pressAt[i] - 4, pressAt[i]) * (1 - tween(frame, pressAt[i] + 2, pressAt[i] + 8)) : 0;
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', fontSize: 19, padding: '16px 20px', borderBottom: `1px solid ${C.border}`, background: `rgba(18,128,92,${0.06 * d})` }}>
                <div style={{ width: widths[0] }}>{r.date}</div>
                <div style={{ width: widths[1] }}><div style={{ fontWeight: 600, fontSize: compact ? 17 : 19 }}>{r.title}</div><div style={{ fontSize: 14, color: C.tertiary }}>{r.law}</div></div>
                {widths[2] > 0 && <div style={{ width: widths[2] }}>{r.area}</div>}
                <div style={{ width: widths[3] }}>
                  <span style={{ fontSize: 15, fontWeight: 600, padding: '5px 12px', borderRadius: 99, background: d > 0.5 ? 'rgba(18,128,92,0.12)' : 'rgba(180,83,9,0.12)', color: d > 0.5 ? C.success : C.warning }}>{d > 0.5 ? 'Done' : 'Due this week'}</span>
                  {d > 0.5 && <div style={{ fontSize: 14, color: C.tertiary, marginTop: 4 }}>{r.doneOn}{r.reference ? ` · ${r.reference}` : ''}</div>}
                </div>
                <div style={{ width: widths[4], textAlign: 'right' }}>
                  {d > 0.5 ? (r.auto ? null : <span style={{ fontSize: 16, color: C.secondary }}>Undo</span>)
                    : r.auto ? <span style={{ fontSize: 14, color: C.tertiary }}>Tracked automatically</span>
                    : <span style={{ display: 'inline-block', fontSize: 16, fontWeight: 600, color: C.cobalt, border: `1.5px solid ${C.cobalt}`, borderRadius: 10, padding: '7px 14px', scale: String(1 - 0.06 * press), background: `rgba(35,80,232,${0.12 * press})` }}>Mark filed</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// phone (laid out in the Phone component's 1080x2400 space; type is set large so it reads on a small screen)

const StatusBar: React.FC<{ dark?: boolean }> = ({ dark }) => (
  <div style={{ height: 110, display: 'flex', alignItems: 'center', padding: '0 60px', fontFamily: FONT, fontSize: 44, fontWeight: 600, color: dark ? '#fff' : C.ink }}>
    9:41
    <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 22 }}>
      {/* signal: four rising bars */}
      <svg width="52" height="36" viewBox="0 0 26 18">{[0, 1, 2, 3].map((i) => <rect key={i} x={i * 7} y={14 - i * 4.4} width="5" height={4 + i * 4.4} rx="1.4" fill="currentColor" />)}</svg>
      {/* wi-fi: dot and two arcs */}
      <svg width="48" height="36" viewBox="0 0 24 18"><path d="M2 6.6 A14 14 0 0 1 22 6.6 L19.4 9.3 A10.4 10.4 0 0 0 4.6 9.3 Z M7.2 11.9 A7 7 0 0 1 16.8 11.9 L14.2 14.6 A3.4 3.4 0 0 0 9.8 14.6 Z M12 18 L10 16 A2.8 2.8 0 0 1 14 16 Z" fill="currentColor" /></svg>
      {/* battery: outline, charge and terminal */}
      <svg width="72" height="36" viewBox="0 0 36 18"><rect x="1" y="1.5" width="30" height="15" rx="4" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2" /><rect x="4" y="4.5" width="21" height="9" rx="2" fill="currentColor" /><path d="M33 6.5 a2.5 2.5 0 0 1 0 5 z" fill="currentColor" fillOpacity="0.45" /></svg>
    </span>
  </div>
);

const Header: React.FC<{ title: string; right?: string }> = ({ title, right }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 36, padding: '30px 56px 34px', fontFamily: FONT }}>
    <span style={{ fontSize: 64, color: C.cobalt }}>←</span>
    <span style={{ fontSize: 66, fontWeight: 600, color: C.ink }}>{title}</span>
    {right && <span style={{ marginLeft: 'auto', fontSize: 46, color: C.cobalt, fontWeight: 600 }}>{right}</span>}
  </div>
);

/** Notifications list, with the new payslip line arriving on top (the app's own wording). */
export const NotificationsScreen: React.FC<{ frame: number; arriveAt: number; pressAt: number }> = ({ frame, arriveAt, pressAt }) => {
  const a = tween(frame, arriveAt, arriveAt + 12);
  const press = tween(frame, pressAt - 4, pressAt) * (1 - tween(frame, pressAt + 4, pressAt + 12));
  const item = (title: string, msg: string, when: string, fresh: boolean, color: string, key: string, style?: React.CSSProperties) => (
    <div key={key} style={{ display: 'flex', gap: 34, padding: '40px 46px', borderBottom: `2px solid ${C.border}`, alignItems: 'flex-start', ...style }}>
      <div style={{ width: 100, height: 100, borderRadius: 26, background: color, flexShrink: 0 }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 56, fontWeight: 600, color: C.ink }}>{title}</div>
        <div style={{ fontSize: 46, color: C.secondary, lineHeight: 1.3, marginTop: 6 }}>{msg}</div>
        <div style={{ fontSize: 40, color: C.tertiary, marginTop: 8 }}>{when}</div>
      </div>
      {fresh && <div style={{ width: 26, height: 26, borderRadius: 99, background: C.cobalt, marginTop: 30 }} />}
    </div>
  );
  return (
    <div style={{ fontFamily: FONT, background: C.bg, height: 2400 }}>
      <StatusBar />
      <Header title="Notifications" right="Mark all read" />
      <div style={{ padding: '0 40px' }}>
        <div style={{ fontSize: 40, fontWeight: 600, color: C.secondary, letterSpacing: 4, margin: '10px 10px 24px' }}>NEW</div>
        <div style={{ background: '#fff', borderRadius: 50, overflow: 'hidden' }}>
          <div style={{ height: 290 * a, overflow: 'hidden', background: `rgba(35,80,232,${0.06 + 0.1 * press})` }}>
            {item('Payslip available', 'Your payslip for 12/2026 is ready', 'Just now', true, '#D8F0E6', 'p', { opacity: a, translate: `0px ${(1 - a) * -40}px` })}
          </div>
          {item('Leave approved', 'Your Casual Leave (2026-12-24) was approved', '23 Dec, 6:10 pm', false, '#E8EEFF', 'l')}
          {item('New announcement', 'Office closed on 1 January', '22 Dec, 11:00 am', false, '#FFF1DB', 'a')}
          {item('Expense claim approved', '₹640 approved: it will be reimbursed with your next salary', '20 Dec, 4:32 pm', false, '#FDE7E4', 'e')}
        </div>
      </div>
    </div>
  );
};

/** Rahul's payslip, in the app's layout: take-home card with its bar, earnings, deductions. */
export const PayslipScreen: React.FC<{ frame: number; at: number }> = ({ frame, at }) => {
  const r = (i: number) => ({ opacity: tween(frame, at + 4 + i * 2, at + 14 + i * 2), translate: `0px ${tween(frame, at + 4 + i * 2, at + 18 + i * 2, 30, 0)}px` });
  const ded = SLIP.pf + SLIP.esi + SLIP.pt;
  const take = Math.round((SLIP.net / SLIP.gross) * 100);
  const line = (k: string, v: string, bold = false) => (
    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: bold ? 54 : 50, fontWeight: bold ? 600 : 400, color: C.ink, padding: '20px 0', borderTop: bold ? `2px solid ${C.border}` : 'none', marginTop: bold ? 10 : 0 }}><span style={{ color: bold ? C.ink : C.secondary }}>{k}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{v}</span></div>
  );
  return (
    <div style={{ fontFamily: FONT, background: C.bg, height: 2400 }}>
      <StatusBar />
      <Header title="Dec 2026" />
      <div style={{ padding: '0 44px' }}>
        <div style={{ background: '#fff', borderRadius: 50, padding: '46px 50px', ...r(0) }}>
          <div style={{ fontSize: 44, color: C.secondary }}>Take-home for {MONTH}</div>
          <div style={{ fontSize: 132, fontWeight: 600, color: C.ink, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>{inr(SLIP.net * tween(frame, at + 2, at + 22))}</div>
          <div style={{ fontSize: 40, color: C.secondary }}>Paid days 31 of 31 · New tax regime</div>
          <div style={{ height: 22, borderRadius: 99, background: '#FDE7E4', marginTop: 36, overflow: 'hidden' }}><div style={{ height: '100%', width: `${take * tween(frame, at + 8, at + 26)}%`, background: C.cobalt, borderRadius: 99 }} /></div>
          <div style={{ display: 'flex', gap: 40, fontSize: 38, color: C.secondary, marginTop: 20 }}><span><span style={{ color: C.cobalt }}>●</span> Take-home {take}%</span><span><span style={{ color: C.danger }}>●</span> Deductions {100 - take}%</span></div>
        </div>
        <div style={{ fontSize: 40, fontWeight: 600, color: C.secondary, letterSpacing: 4, margin: '50px 10px 20px', ...r(1) }}>EARNINGS</div>
        <div style={{ background: '#fff', borderRadius: 50, padding: '22px 50px', ...r(1) }}>
          {line('Basic Salary', inr(SLIP.basic))}{line('House Rent Allowance', inr(SLIP.hra))}{line('Special Allowance', inr(SLIP.special))}{line('Gross pay', inr(SLIP.gross), true)}
        </div>
        <div style={{ fontSize: 40, fontWeight: 600, color: C.secondary, letterSpacing: 4, margin: '50px 10px 20px', ...r(2) }}>DEDUCTIONS</div>
        <div style={{ background: '#fff', borderRadius: 50, padding: '22px 50px', ...r(2) }}>
          {line('Provident Fund (Employee)', inr(SLIP.pf))}{line('ESI (Employee)', inr(SLIP.esi))}{line('Professional Tax', inr(SLIP.pt))}{line('Total deductions', inr(ded), true)}
        </div>
      </div>
    </div>
  );
};

/** The manager's Approvals screen with Ananya's half-day request. */
export const ApprovalsScreen: React.FC<{ frame: number; okAt: number }> = ({ frame, okAt }) => {
  const ok = tween(frame, okAt, okAt + 10);
  const press = tween(frame, okAt - 6, okAt) * (1 - tween(frame, okAt + 2, okAt + 10));
  return (
    <div style={{ fontFamily: FONT, background: C.bg, height: 2400 }}>
      <StatusBar />
      <Header title="Approvals" />
      <div style={{ display: 'flex', gap: 24, padding: '0 44px 40px' }}>
        {[['✓ Leave 1', true], ['Attendance', false], ['Expenses', false]].map(([l, on]) => (
          <div key={l as string} style={{ fontSize: 44, fontWeight: 600, padding: '24px 40px', borderRadius: 99, background: on ? C.ink : '#fff', color: on ? '#fff' : C.ink, border: on ? 'none' : `3px solid ${C.border}` }}>{l}</div>
        ))}
      </div>
      <div style={{ margin: '0 44px', background: '#fff', borderRadius: 54, padding: '56px 50px', boxShadow: '0 20px 60px rgba(18,26,51,0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 34 }}>
          <div style={{ width: 150, height: 150, borderRadius: 99, background: '#FBE7D6', display: 'grid', placeItems: 'center', fontSize: 58, fontWeight: 600, color: '#A4561A' }}>AR</div>
          <div><div style={{ fontSize: 66, fontWeight: 600, color: C.ink }}>{LEAVE.name}</div><div style={{ fontSize: 46, color: C.secondary }}>{LEAVE.code}</div></div>
        </div>
        <div style={{ fontSize: 76, fontWeight: 600, color: C.ink, marginTop: 50 }}>{LEAVE.kind} · {LEAVE.days}</div>
        <div style={{ fontSize: 54, color: C.secondary, marginTop: 10 }}>{LEAVE.when}</div>
        <div style={{ fontSize: 48, color: C.secondary, background: C.bg, borderRadius: 30, padding: '34px 40px', marginTop: 40 }}>{LEAVE.reason}</div>
        <div style={{ display: 'flex', gap: 30, marginTop: 50, height: 170 }}>
          <div style={{ flex: 1, borderRadius: 99, background: '#FDE7E8', display: 'grid', placeItems: 'center', fontSize: 60, fontWeight: 600, color: C.danger, opacity: 1 - ok }}>Reject</div>
          <div style={{ flex: 1, borderRadius: 99, background: ok > 0.5 ? C.success : C.cobalt, display: 'grid', placeItems: 'center', fontSize: 60, fontWeight: 600, color: '#fff', scale: String(1 - 0.05 * press) }}>{ok > 0.5 ? 'Approved' : 'Approve'}</div>
        </div>
      </div>
    </div>
  );
};
