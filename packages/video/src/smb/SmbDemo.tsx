/**
 * "Payday at a small shop": a ~50 s demo for small Indian business owners. Every screen is rebuilt as moving parts in
 * the app's own design language (docs/DESIGN.md: Inter, cobalt and ice, ease-out without overshoot) with the dummy
 * company in ./data.ts, and every beat is timed to the word in the voiceover (./timing.ts).
 * The same scenes lay themselves out for 16:9 and, with their own layout and a caption band, for 9:16.
 */
import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, easeInOut, easeOut, tween } from '../theme';
import { AppIcon, Phone, Rings, Tap } from '../ui';
import { COMPANY, DEADLINES, LEAVE, MONTH, RUN, SLIP, STAFF, inr } from './data';
import { LINE_AT, LINE_LEN, LINES, TOTAL_FRAMES, lineFrame, wf } from './timing';

export const SMB_FRAMES = TOTAL_FRAMES;

// ---------------------------------------------------------------------------------------------------------------
// layout

/** Portrait keeps its lower part for captions, above where WhatsApp and Reddit draw their own controls. */
const useStage = () => {
  const { width, height } = useVideoConfig();
  const landscape = width >= height;
  const W = width;
  const H = landscape ? height : 1380;
  return { W, H, landscape, u: landscape ? width / 1920 : width / 1080 };
};

const T = { title: { fontFamily: FONT, fontWeight: 600, color: C.ink, letterSpacing: '-0.02em', lineHeight: 1.08 } as React.CSSProperties };

/** Words that land one by one, each on its own spoken frame. */
const Words: React.FC<{ parts: [string, number][]; size: number; color?: string; align?: 'left' | 'center'; style?: React.CSSProperties }> = ({ parts, size, color = C.ink, align = 'center', style }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ ...T.title, fontSize: size, color, textAlign: align, ...style }}>
      {parts.map(([w, at], i) => (
        <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: 0.14 * size, marginBottom: -0.14 * size }}>
          <span style={{ display: 'inline-block', translate: `0px ${tween(f, at, at + 14, 0.85 * size, 0)}px`, opacity: tween(f, at, at + 9) }}>{w}&nbsp;</span>
        </span>
      ))}
    </div>
  );
};

/** A white app surface with the soft two-layer shadow the app uses. */
const Surface: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode; r?: number }> = ({ style, children, r = 28 }) => (
  <div style={{ position: 'absolute', background: C.surface, borderRadius: r, boxShadow: '0 40px 110px rgba(18,26,51,0.16), 0 6px 18px rgba(18,26,51,0.08), inset 0 0 0 1.5px rgba(227,231,242,0.9)', overflow: 'hidden', ...style }}>{children}</div>
);

const Pill: React.FC<{ text: string; bg: string; color: string; size: number; style?: React.CSSProperties }> = ({ text, bg, color, size, style }) => (
  <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: size, color, background: bg, borderRadius: 999, padding: `${0.32 * size}px ${0.8 * size}px`, whiteSpace: 'nowrap', ...style }}>{text}</span>
);

const Check: React.FC<{ size: number; p: number; color?: string }> = ({ size, p, color = C.success }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" style={{ display: 'block' }}>
    <circle cx="24" cy="24" r="22" fill={color} opacity={Math.min(1, p * 2)} />
    <path d="M14 25 L21 32 L35 17" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="34" strokeDashoffset={34 * (1 - Math.max(0, p * 2 - 1))} />
  </svg>
);

const count = (f: number, from: number, to: number, a: number, b: number) => Math.round(interpolate(f, [from, to], [a, b], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut }));

// ---------------------------------------------------------------------------------------------------------------
// background: parchment with a slow cobalt light that follows the story

const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const x = interpolate(f, [0, SMB_FRAMES], [0.25, 0.75]);
  const y = 0.35 + 0.08 * Math.sin(f / 90);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(${width * 0.9}px ${height * 0.8}px at ${x * 100}% ${y * 100}%, rgba(35,80,232,0.13), rgba(35,80,232,0) 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(${width * 0.6}px ${height * 0.6}px at ${(1 - x) * 100}% 95%, rgba(169,231,255,0.35), rgba(169,231,255,0) 70%)` }} />
    </AbsoluteFill>
  );
};

/** Fades a scene in and out around its window, with a little depth (scale) so cuts feel like camera moves. */
const SceneWindow: React.FC<{ from: number; to: number; children: React.ReactNode; fade?: number; push?: number }> = ({ from, to, children, fade = 10, push = 0.04 }) => {
  const f = useCurrentFrame();
  fade = Math.max(1, fade);
  if (f < from - 1 || f > to + fade + 1) return null;
  const o = (from <= 0 ? 1 : tween(f, from, from + fade, 0, 1, easeInOut)) * (1 - tween(f, to, to + fade, 0, 1, easeInOut));
  const s = interpolate(f, [from, to + fade], [1 + push * 0.4, 1 + push], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) * (1 - 0.03 * tween(f, to, to + fade, 0, 1, easeInOut));
  return <AbsoluteFill style={{ opacity: o, scale: String(s) }}>{children}</AbsoluteFill>;
};

// ---------------------------------------------------------------------------------------------------------------
// 1. payday: the spreadsheet

const Spreadsheet: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape, u } = useStage();
  const end = wf('with');
  const collapse = tween(f, end - 14, end + 6, 0, 1, easeInOut);
  const w = landscape ? 1400 : 900;
  const rowH = landscape ? 62 : 66;
  const x = (W - w) / 2;
  const y = landscape ? 330 : 470;
  const tilt = interpolate(f, [0, end], [16, 6], { extrapolateRight: 'clamp' });
  const scroll = interpolate(f, [wf('very'), end], [0, rowH * 3], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut });
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: landscape ? 70 : 150 }}>
        <Words parts={[['Payday', wf('payday')], ['again.', wf('again')]]} size={landscape ? 96 : 104} />
        <div style={{ marginTop: 18 }}>
          <Words parts={[['12', wf('twelve')], ['salaries,', wf('salaries')], ['one', wf('one')], ['very', wf('very')], ['long', wf('long')], ['spreadsheet.', wf('spreadsheet')]]} size={landscape ? 46 : 50} color={C.secondary} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: x, top: y, width: w, perspective: 1800, opacity: 1 - collapse, scale: String(1 - 0.6 * collapse), transformOrigin: '50% 30%' }}>
        <div style={{ transform: `rotateX(${tilt}deg)`, transformOrigin: '50% 0%', background: '#fff', borderRadius: 22, boxShadow: '0 50px 120px rgba(18,26,51,0.18)', overflow: 'hidden', border: `1.5px solid ${C.border}` }}>
          <div style={{ display: 'flex', background: '#EEF1F7', fontFamily: FONT, fontWeight: 600, fontSize: landscape ? 26 : 25, color: C.secondary, height: rowH, alignItems: 'center' }}>
            {['#', 'Employee', 'Gross', 'PF', 'ESI', 'PT', 'TDS', 'Net'].map((h, i) => <div key={h} style={{ width: [60, 280, 150, 110, 110, 100, 110, 140][i] * (w / 1160), paddingLeft: 16 }}>{h}</div>)}
          </div>
          <div style={{ height: rowH * (landscape ? 9 : 10), overflow: 'hidden' }}>
            <div style={{ translate: `0px ${-scroll}px` }}>
              {STAFF.map((s, r) => {
                const shown = tween(f, 4 + r * 3, 14 + r * 3);
                return (
                  <div key={s.name} style={{ display: 'flex', height: rowH, alignItems: 'center', fontFamily: FONT, fontSize: landscape ? 28 : 27, color: C.ink, borderTop: `1px solid ${C.border}`, opacity: shown }}>
                    {[String(r + 1), s.name, inr(s.gross), '?', '?', '?', '?', '?'].map((c, i) => (
                      <div key={i} style={{ width: [60, 280, 150, 110, 110, 100, 110, 140][i] * (w / 1160), paddingLeft: 16, color: c === '?' ? C.danger : C.ink, fontWeight: c === '?' ? 600 : 400, background: c === '?' && (r + i) % 3 === 0 ? 'rgba(200,40,58,0.06)' : 'transparent' }}>{c}</div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', right: x + (landscape ? 10 * u : 0), top: y - 64, opacity: tween(f, 8, 20) }}>
        <Pill text="31 Dec, 10:40 PM" bg="rgba(200,40,58,0.1)" color={C.danger} size={26} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 2. JantaHR: one click

const RunCard: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const at = wf('with');
  const iconIn = tween(f, at - 4, at + 16);
  const tapAt = wf('minutes') - 4;
  const done = tween(f, tapAt + 10, tapAt + 22);
  const cw = landscape ? 1040 : 920;
  const cx = (W - cw) / 2;
  const cy = landscape ? 470 : 660;
  const iconY = landscape ? 100 : 200;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: W / 2 - 70, top: iconY, opacity: iconIn, scale: String(0.7 + 0.3 * iconIn) }}>
        <AppIcon size={140} progress={tween(f, at, at + 30)} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: iconY + 170 }}>
        <Words parts={[['Minutes,', wf('minutes')], ['not', wf('not')], ['your', wf('your')], ['whole', wf('whole')], ['weekend.', wf('weekend')]]} size={landscape ? 76 : 82} />
      </div>
      <Surface style={{ left: cx, top: cy + tween(f, at + 4, at + 22, 60, 0), width: cw, height: landscape ? 380 : 440, opacity: tween(f, at + 4, at + 18) }}>
        <div style={{ padding: '46px 54px', fontFamily: FONT }}>
          <div style={{ fontSize: 32, color: C.secondary }}>{COMPANY} · 12 employees</div>
          <div style={{ fontSize: 58, fontWeight: 600, color: C.ink, marginTop: 10 }}>{MONTH} payroll</div>
          <div style={{ display: 'flex', flexDirection: landscape ? 'row' : 'column', alignItems: landscape ? 'center' : 'flex-start', gap: 24, marginTop: 44 }}>
            <div style={{ position: 'relative', height: 96, width: 360, borderRadius: 999, background: done > 0.5 ? C.success : C.cobalt, color: '#fff', fontSize: 36, fontWeight: 600, display: 'grid', placeItems: 'center' }}>
              {done > 0.5 ? 'Payroll ready' : 'Run payroll'}
              <Tap x={180} y={48} at={tapAt} size={110} color="#fff" />
            </div>
            <div style={{ fontSize: 32, color: C.secondary, opacity: done }}>PF, ESI, PT and TDS worked out</div>
          </div>
        </div>
      </Surface>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 3. deductions peel off the salary bill

const PEEL: { key: keyof typeof RUN; label: string; word: string; nth?: number }[] = [
  { key: 'pf', label: 'PF', word: 'p' },
  { key: 'esi', label: 'ESI', word: 'e' },
  { key: 'pt', label: 'Professional tax', word: 'professional' },
  { key: 'tds', label: 'TDS', word: 't' },
];

const Peel: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const start = wf('p') - 18;
  const gross = count(f, start - 10, start + 14, 0, RUN.gross);
  let left = RUN.gross;
  const times = PEEL.map((p) => wf(p.word));
  PEEL.forEach((p, i) => { left -= RUN[p.key] * tween(f, times[i], times[i] + 14); });
  const netAt = wf('worked');
  const netShown = tween(f, netAt - 6, netAt + 10);
  const big = landscape ? 128 : 112;
  const numX = landscape ? 160 : 0;
  const numW = landscape ? 900 : W;
  const numY = landscape ? 300 : 210;
  const listX = landscape ? 1120 : 110;
  const listY = landscape ? 250 : 640;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: numX, top: numY, width: numW, textAlign: landscape ? 'left' : 'center', fontFamily: FONT }}>
        <div style={{ fontSize: 32, color: C.secondary, fontWeight: 600 }}>{netShown > 0.5 ? 'Net pay for 12 people' : 'Salary bill for 12 people'}</div>
        <div style={{ fontSize: big, fontWeight: 600, color: netShown > 0.5 ? C.success : C.ink, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', marginTop: 6 }}>{inr(netShown > 0.5 ? RUN.net : f < start + 14 ? gross : left)}</div>
        <div style={{ fontSize: 28, color: C.secondary, marginTop: 10, opacity: netShown }}>{`from ${inr(RUN.gross)} gross, for ${MONTH}`}</div>
      </div>
      {PEEL.map((p, i) => {
        const at = times[i];
        const fly = tween(f, at, at + 16);
        const fromX = landscape ? numX + 200 : W / 2 - 200;
        const fromY = numY + 110;
        const toX = listX;
        const toY = listY + i * (landscape ? 128 : 130);
        return (
          <Surface key={p.key} r={22} style={{ left: interpolate(fly, [0, 1], [fromX, toX]), top: interpolate(fly, [0, 1], [fromY, toY]), width: landscape ? 640 : 860, height: 104, opacity: tween(f, at - 2, at + 6), scale: String(interpolate(fly, [0, 1], [0.6, 1])), transformOrigin: '0 50%' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%', padding: '0 34px', fontFamily: FONT }}>
              <span style={{ fontSize: 36, fontWeight: 600, color: C.ink }}>{p.label}</span>
              <span style={{ fontSize: 40, fontWeight: 600, color: C.cobalt, fontVariantNumeric: 'tabular-nums' }}>−{inr(RUN[p.key])}</span>
            </div>
          </Surface>
        );
      })}
      <div style={{ position: 'absolute', left: landscape ? numX : 0, right: landscape ? undefined : 0, top: landscape ? 640 : 1210, opacity: netShown }}>
        <Words align={landscape ? 'left' : 'center'} parts={[['Worked', netAt], ['out', netAt + 4], ['for', netAt + 8], ['you.', netAt + 12]]} size={landscape ? 56 : 58} color={C.ink} />
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 4 + 5. the payslip travels to a phone; the same phone approves leave

const SlipRows = ({ size }: { size: number }) => (
  <div style={{ fontFamily: FONT, fontSize: size, color: C.ink }}>
    {[['Basic', SLIP.basic], ['HRA', SLIP.hra], ['Special allowance', SLIP.special], ['PF', -SLIP.pf], ['ESI', -SLIP.esi], ['Professional tax', -SLIP.pt]].map(([k, v]) => (
      <div key={k as string} style={{ display: 'flex', justifyContent: 'space-between', padding: `${size * 0.32}px 0`, borderTop: `1px solid ${C.border}` }}>
        <span style={{ color: C.secondary }}>{k}</span><span style={{ fontVariantNumeric: 'tabular-nums', color: (v as number) < 0 ? C.cobalt : C.ink }}>{(v as number) < 0 ? `−${inr(-(v as number))}` : inr(v as number)}</span>
      </div>
    ))}
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: `${size * 0.45}px 0 0`, borderTop: `2px solid ${C.ink}`, fontWeight: 600, fontSize: size * 1.15 }}>
      <span>Net pay</span><span style={{ color: C.success }}>{inr(SLIP.net)}</span>
    </div>
  </div>
);

const PhoneScenes: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const approveAt = wf('approve');
  const slipAt = wf('payslip');
  const landAt = wf('lands');
  const leaveAt = wf('leave');
  const tapAt = wf('tap');
  const okAt = wf('approved');
  const phoneH = landscape ? 930 : 1000;
  const phoneW = phoneH * 0.45;
  const phoneX = landscape ? 1180 : (W - phoneW) / 2;
  const phoneY = landscape ? 75 : 290;
  const phoneIn = tween(f, approveAt + 6, approveAt + 26);
  // the payslip card: appears beside the approve button, then shrinks into the phone
  const slipIn = tween(f, approveAt + 8, approveAt + 22);
  const slipFly = tween(f, slipAt, landAt + 4, 0, 1, easeInOut);
  const slipX0 = landscape ? 160 : W / 2 - 330;
  const slipY0 = landscape ? 440 : 330;
  const slipX = interpolate(slipFly, [0, 1], [slipX0, phoneX + phoneW * 0.08]);
  const slipY = interpolate(slipFly, [0, 1], [slipY0, phoneY + phoneH * 0.18]);
  const slipS0 = landscape ? 0.85 : 0.88;
  const slipS = interpolate(slipFly, [0, 1], [slipS0, (phoneW * 0.84) / 760]);
  const toast = tween(f, landAt, landAt + 12);
  const manager = tween(f, leaveAt - 4, leaveAt + 10);
  const ok = tween(f, okAt - 4, okAt + 12);
  const headY = landscape ? 110 : 70;
  return (
    <AbsoluteFill>
      {/* left column (landscape) or top line (portrait): what is happening */}
      <div style={{ position: 'absolute', left: landscape ? 160 : 40, top: headY, width: landscape ? 900 : W - 80, textAlign: landscape ? 'left' : 'center' }}>
        {manager < 0.5 ? (
          <Words align={landscape ? 'left' : 'center'} parts={[['Approve', approveAt], ['the', approveAt + 3], ['run.', approveAt + 6], ['Payslips', slipAt], ['reach', landAt - 2], ['every', landAt], ['phone.', landAt + 3]]} size={landscape ? 62 : 56} />
        ) : (
          <Words align={landscape ? 'left' : 'center'} parts={[['Leave', leaveAt], ['requests,', leaveAt + 6], ['one', tapAt - 4], ['tap.', tapAt]]} size={landscape ? 62 : 56} />
        )}
      </div>
      {/* the approve card (landscape: left, portrait: hidden behind the phone once it arrives) */}
      <Surface style={{ left: landscape ? 160 : W / 2 - 420, top: landscape ? 290 : 240, width: landscape ? 860 : 840, height: 112, opacity: tween(f, approveAt - 12, approveAt) * (1 - manager) * (landscape ? 1 - 0.85 * slipFly : 1 - phoneIn) }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%', padding: '0 20px 0 36px', fontFamily: FONT }}>
          <span style={{ fontSize: 32, fontWeight: 600, color: C.ink }}>{MONTH} · {inr(RUN.net)}</span>
          <div style={{ position: 'relative', height: 72, padding: '0 34px', borderRadius: 999, background: f > approveAt + 6 ? C.success : C.cobalt, color: '#fff', fontSize: 28, fontWeight: 600, display: 'grid', placeItems: 'center' }}>
            {f > approveAt + 6 ? 'Approved' : 'Approve run'}
            <Tap x={90} y={36} at={approveAt} size={80} color="#fff" />
          </div>
        </div>
      </Surface>
      {/* the phone */}
      <div style={{ opacity: phoneIn, translate: `0px ${(1 - phoneIn) * 120}px` }}>
        <Phone x={phoneX} y={phoneY} h={phoneH}>
          <AbsoluteFill style={{ background: manager > 0.5 ? C.bg : `linear-gradient(180deg, ${C.deep}, ${C.cobalt})` }} />
          {/* employee lock screen */}
          <div style={{ position: 'absolute', inset: 0, opacity: 1 - manager }}>
            <div style={{ position: 'absolute', top: 240, width: '100%', textAlign: 'center', fontFamily: FONT, color: '#fff' }}>
              <div style={{ fontSize: 250, fontWeight: 600, letterSpacing: -8 }}>9:41</div>
              <div style={{ fontSize: 66, opacity: 0.85 }}>Thursday, 31 December</div>
            </div>
            <div style={{ position: 'absolute', left: 50, right: 50, top: 780, borderRadius: 70, background: 'rgba(255,255,255,0.96)', padding: '56px 56px', fontFamily: FONT, opacity: toast, translate: `0px ${(1 - toast) * -100}px`, scale: String(0.94 + 0.06 * toast) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
                <AppIcon size={150} />
                <div><div style={{ fontSize: 50, color: C.secondary }}>JantaHR · now</div><div style={{ fontSize: 70, fontWeight: 600, color: C.ink, lineHeight: 1.15 }}>Your December payslip</div></div>
              </div>
              <div style={{ fontSize: 64, color: C.ink, marginTop: 30 }}>Net pay <span style={{ fontWeight: 600, color: C.success }}>{inr(SLIP.net)}</span></div>
            </div>
          </div>
          {/* manager approvals */}
          <div style={{ position: 'absolute', inset: 0, opacity: manager, fontFamily: FONT }}>
            <div style={{ padding: '190px 64px 0', fontSize: 100, fontWeight: 600, color: C.ink }}>Approvals</div>
            <div style={{ position: 'absolute', left: 44, right: 44, top: 420, background: '#fff', borderRadius: 64, padding: '64px 56px', boxShadow: '0 20px 60px rgba(18,26,51,0.1)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 34 }}>
                <div style={{ width: 160, height: 160, borderRadius: 99, background: C.ice, display: 'grid', placeItems: 'center', fontSize: 64, fontWeight: 600, color: C.deep }}>AR</div>
                <div><div style={{ fontSize: 72, fontWeight: 600, color: C.ink }}>{LEAVE.name}</div><div style={{ fontSize: 58, color: C.secondary }}>{LEAVE.kind}</div></div>
              </div>
              <div style={{ fontSize: 64, color: C.ink, marginTop: 50 }}>{LEAVE.when} · {LEAVE.length}</div>
              <div style={{ display: 'flex', gap: 30, marginTop: 60 }}>
                <div style={{ flex: 1, height: 170, borderRadius: 99, border: `4px solid ${C.border}`, display: 'grid', placeItems: 'center', fontSize: 62, fontWeight: 600, color: C.danger, opacity: 1 - ok }}>Reject</div>
                <div style={{ position: 'relative', flex: 1, height: 170, borderRadius: 99, background: ok > 0.5 ? C.success : C.cobalt, display: 'grid', placeItems: 'center', fontSize: 62, fontWeight: 600, color: '#fff' }}>
                  {ok > 0.5 ? 'Approved' : 'Approve'}
                  <Tap x={230} y={85} at={tapAt} size={170} color="#fff" />
                </div>
              </div>
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, display: 'grid', placeItems: 'center', opacity: ok }}><Check size={280} p={ok} /></div>
          </div>
        </Phone>
      </div>
      {/* the payslip card */}
      <Surface style={{ left: slipX, top: slipY, width: 760, height: 620, opacity: slipIn * (1 - tween(f, landAt, landAt + 8)), scale: String(slipS), transformOrigin: '0 0' }}>
        <div style={{ padding: '36px 44px' }}>
          <div style={{ fontFamily: FONT, fontSize: 26, color: C.secondary }}>Payslip · {MONTH}</div>
          <div style={{ fontFamily: FONT, fontSize: 42, fontWeight: 600, color: C.ink, margin: '4px 0 18px' }}>{SLIP.name}</div>
          <SlipRows size={28} />
        </div>
      </Surface>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 6. every deadline on one calendar

const Calendar: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const at = wf('every', 1);
  const ticks = [wf('salary', 1), wf('t', 1), wf('p', 1), wf('e', 1)];
  const filed = wf('ticked');
  const gw = landscape ? 640 : 700;
  const gx = landscape ? 170 : (W - gw) / 2;
  const gy = landscape ? 230 : 200;
  const lx = landscape ? 880 : (W - 900) / 2;
  const ly = landscape ? 230 : 900;
  const cell = gw / 7;
  // January 2027 starts on a Friday
  const days = Array.from({ length: 35 }, (_, i) => i - 3).map((d) => (d >= 1 && d <= 31 ? d : null));
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: landscape ? 70 : 76 }}>
        <Words parts={[['Every', at], ['deadline,', wf('deadline')], ['on', wf('sits')], ['one', wf('one', 2)], ['calendar.', wf('calendar')]]} size={landscape ? 76 : 56} />
      </div>
      <Surface style={{ left: gx, top: gy, width: gw, height: cell * 5 + 150, opacity: tween(f, at - 6, at + 10), translate: `0px ${tween(f, at - 6, at + 14, 50, 0)}px` }}>
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 32, color: C.ink, padding: '26px 30px 0' }}>January 2027</div>
        <div style={{ display: 'flex', padding: '18px 0 0' }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} style={{ width: cell, textAlign: 'center', fontFamily: FONT, fontSize: 22, fontWeight: 600, color: C.tertiary }}>{d}</div>)}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', padding: '4px 0 0' }}>
          {days.map((d, i) => {
            const hot = d === 7 || d === 15;
            const done = hot && f > (d === 7 ? ticks[1] : ticks[3]) + 8;
            return (
              <div key={i} style={{ width: cell, height: cell, display: 'grid', placeItems: 'center' }}>
                {d && <div style={{ width: cell * 0.72, height: cell * 0.72, borderRadius: 99, display: 'grid', placeItems: 'center', fontFamily: FONT, fontSize: 26, fontWeight: hot ? 600 : 400, color: hot ? '#fff' : C.ink, background: hot ? (done ? C.success : C.cobalt) : 'transparent' }}>{d}</div>}
              </div>
            );
          })}
        </div>
      </Surface>
      {DEADLINES.map((d, i) => {
        const t = ticks[i];
        const p = tween(f, t - 2, t + 14);
        return (
          <Surface key={i} r={22} style={{ left: lx, top: ly + i * (landscape ? 124 : 116), width: landscape ? 860 : 900, height: landscape ? 108 : 102, opacity: tween(f, at + 4 + i * 4, at + 16 + i * 4), translate: `${tween(f, at + 4 + i * 4, at + 20 + i * 4, 60, 0)}px 0px` }}>
            <div style={{ display: 'flex', alignItems: 'center', height: '100%', padding: '0 30px', gap: 26, fontFamily: FONT }}>
              <div style={{ width: 130, textAlign: 'center', whiteSpace: 'nowrap', lineHeight: 1.1 }}><div style={{ fontSize: 22, color: C.secondary }}>{d.dow}</div><div style={{ fontSize: 34, fontWeight: 600, color: C.ink }}>{d.day} Jan</div></div>
              <div style={{ flex: 1 }}><div style={{ fontSize: 34, fontWeight: 600, color: C.ink }}>{d.what}</div><div style={{ fontSize: 24, color: C.secondary }}>{f > filed ? (i === 1 ? 'Challan number saved' : 'Filed') : d.note}</div></div>
              <Check size={56} p={p} />
            </div>
          </Surface>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 7. price

const Price: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const at = wf('payroll', 1);
  const free = wf('free');
  const ten = wf('ten');
  const bigger = wf('bigger');
  const fortyNine = wf('forty-nine');
  const size = landscape ? 64 : 70;
  const gap = landscape ? 22 : 18;
  const rowW = 11 * size + 10 * gap;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: landscape ? 140 : 170 }}>
        <Words parts={[['Payroll', at], ['is', at + 4], ['free', free]]} size={landscape ? 120 : 120} color={C.ink} />
        <div style={{ marginTop: 10 }}><Words parts={[['for', wf('for', 1)], ['up', wf('up')], ['to', wf('to', 1)], ['10', ten], ['employees.', wf('employees')]]} size={landscape ? 60 : 64} color={C.secondary} /></div>
      </div>
      <div style={{ position: 'absolute', left: (W - rowW) / 2, top: landscape ? 520 : 640, display: 'flex', gap }}>
        {Array.from({ length: 11 }).map((_, i) => {
          const isPaid = i === 10;
          const t = isPaid ? bigger : free + i * 2;
          const p = tween(f, t, t + 10);
          return (
            <div key={i} style={{ width: size, height: size, borderRadius: 99, background: isPaid ? C.cobalt : C.success, opacity: p, scale: String(0.5 + 0.5 * p), display: 'grid', placeItems: 'center', fontFamily: FONT, fontWeight: 600, fontSize: size * 0.34, color: '#fff' }}>{isPaid ? '11+' : i + 1}</div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: landscape ? 700 : 860, textAlign: 'center', fontFamily: FONT, opacity: tween(f, bigger, bigger + 12), translate: `0px ${tween(f, bigger, bigger + 16, 30, 0)}px` }}>
        <div style={{ fontSize: landscape ? 44 : 48, color: C.secondary }}>Bigger teams, from</div>
        <div style={{ fontSize: landscape ? 110 : 120, fontWeight: 600, color: C.cobalt, letterSpacing: '-0.03em', opacity: tween(f, fortyNine, fortyNine + 10) }}>₹49</div>
        <div style={{ fontSize: landscape ? 36 : 40, color: C.secondary, opacity: tween(f, fortyNine + 8, fortyNine + 20) }}>per employee a month, billed yearly</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 8. free setup and the address

const End: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, landscape } = useStage();
  const at = wf('moving');
  const setAt = wf('set');
  const startAt = wf('start');
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: `linear-gradient(160deg, ${C.cobalt}, ${C.deep})`, opacity: tween(f, at - 6, at + 12) }} />
      <div style={{ opacity: tween(f, at, at + 20) }}><Rings cx={W / 2} cy={H * 0.32} base={140} gap={90} count={6} /></div>
      <div style={{ position: 'absolute', left: W / 2 - 90, top: H * 0.32 - 90, opacity: tween(f, at, at + 14) }}><AppIcon size={180} progress={tween(f, at, at + 30)} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.32 + 140 }}>
        <Words parts={[['Moving', at], ['from', at + 4], ['spreadsheets?', wf('spreadsheets')]]} size={landscape ? 54 : 58} color={C.ice} />
        <div style={{ marginTop: 16 }}><Words parts={[["We'll", setAt - 6], ['set', setAt], ['it', setAt + 2], ['up', setAt + 4], ['for', setAt + 6], ['you,', setAt + 9], ['free.', wf('free', 1)]]} size={landscape ? 92 : 90} color="#fff" /></div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.32 + (landscape ? 400 : 460), textAlign: 'center', opacity: tween(f, startAt, startAt + 12), translate: `0px ${tween(f, startAt, startAt + 16, 24, 0)}px` }}>
        <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: landscape ? 46 : 50, color: C.deep, background: '#fff', borderRadius: 999, padding: '20px 46px' }}>jantahr.devshipit.com</span>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// captions (portrait), sound, and the cut

/** Each line split at its sentence break, shown in the caption band while it is spoken. */
const CAPTIONS = LINES.flatMap((line, i) => {
  const parts = line.split(/(?<=[.?]) /);
  const len = LINE_LEN[i];
  const total = parts.reduce((s, p) => s + p.length, 0);
  let t = LINE_AT[i];
  return parts.map((p) => { const d = (len * p.length) / total; const c = { text: p, from: t, to: t + d }; t += d; return c; });
});

const Captions: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const c = CAPTIONS.find((x) => f >= x.from * fps && f < x.to * fps + 6);
  if (!c) return null;
  const o = tween(f, c.from * fps, c.from * fps + 5);
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: 1420, height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 50, lineHeight: 1.25, color: '#fff', background: 'rgba(18,26,51,0.86)', borderRadius: 22, padding: '18px 30px', textAlign: 'center', opacity: o }}>{c.text}</div>
    </div>
  );
};

/** Music sits low under the voice and rises a little in the pauses; it fades in and out. */
const musicVolume = (f: number, fps: number) => {
  const t = f / fps;
  const speaking = LINE_AT.some((a, i) => t > a - 0.3 && t < a + LINE_LEN[i] + 0.1);
  const base = speaking ? 0.07 : 0.13;
  return base * Math.min(1, t / 1.2) * Math.min(1, (SMB_FRAMES / fps - t) / 1.8);
};

const SFX: { src: string; at: () => number; v: number }[] = [
  { src: 'audio/sfx/whoosh.mp3', at: () => wf('with') - 10, v: 0.25 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('minutes') - 4, v: 0.4 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('approve'), v: 0.4 },
  { src: 'audio/sfx/whoosh.mp3', at: () => wf('payslip'), v: 0.2 },
  { src: 'audio/sfx/chime.mp3', at: () => wf('lands'), v: 0.25 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('tap'), v: 0.4 },
  { src: 'audio/sfx/chime.mp3', at: () => wf('approved'), v: 0.25 },
  { src: 'audio/sfx/chime.mp3', at: () => wf('ticked'), v: 0.2 },
  { src: 'audio/sfx/whoosh.mp3', at: () => wf('moving') - 8, v: 0.22 },
];

export const SmbDemo: React.FC<{ captions: boolean; audio: boolean }> = ({ captions, audio }) => {
  const { fps } = useVideoConfig();
  const S = {
    sheet: [0, wf('with') - 2],
    run: [wf('with') - 8, wf('p') - 20],
    peel: [wf('p') - 24, wf('approve') - 14],
    phone: [wf('approve') - 16, wf('every', 1) - 8],
    cal: [wf('every', 1) - 12, wf('payroll', 1) - 8],
    price: [wf('payroll', 1) - 12, wf('moving') - 6],
    end: [wf('moving') - 10, SMB_FRAMES],
  };
  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      <Backdrop />
      <SceneWindow from={S.sheet[0]} to={S.sheet[1]} fade={4}><Spreadsheet /></SceneWindow>
      <SceneWindow from={S.run[0]} to={S.run[1]}><RunCard /></SceneWindow>
      <SceneWindow from={S.peel[0]} to={S.peel[1]}><Peel /></SceneWindow>
      <SceneWindow from={S.phone[0]} to={S.phone[1]} push={0.03}><PhoneScenes /></SceneWindow>
      <SceneWindow from={S.cal[0]} to={S.cal[1]}><Calendar /></SceneWindow>
      <SceneWindow from={S.price[0]} to={S.price[1]}><Price /></SceneWindow>
      <SceneWindow from={S.end[0]} to={S.end[1] + 20} push={0.02}><End /></SceneWindow>
      {captions && <Captions />}
      {audio && (
        <>
          {LINE_AT.map((a, i) => (
            <Sequence key={i} from={lineFrame(i)} durationInFrames={Math.ceil(LINE_LEN[i] * fps) + 2}>
              <Audio src={staticFile(`smb/vo-${i + 1}.mp3`)} />
            </Sequence>
          ))}
          <Audio src={staticFile('audio/music.mp3')} volume={(f) => musicVolume(f, fps)} />
          {SFX.map((s, i) => (
            <Sequence key={`s${i}`} from={Math.max(0, s.at())}>
              <Audio src={staticFile(s.src)} volume={s.v} />
            </Sequence>
          ))}
        </>
      )}
    </AbsoluteFill>
  );
};
