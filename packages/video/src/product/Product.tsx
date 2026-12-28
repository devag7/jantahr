/**
 * JantaHR product video: no people, the app as the hero. Motion identity "done, in blue": every scene finishes one
 * job, a tick draws on the finished thing, and the next scene opens out of that tick as a growing circle. The end
 * card's tick becomes the app icon. Figures are the demo shop's (../smb/data.ts) and add up; wording matches the app.
 */
import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT, easeInOut, inr, tween } from '../theme';
import { AppIcon, Phone, useFormat } from '../ui';
import { LEAVE, RUN } from '../smb/data';
import { NotificationsScreen, PayslipScreen } from '../smb/screens';
import { LINE_AT, SCENE_AT, SCENE_LEN, SEG, TOTAL_FRAMES, W, wf } from './timing';

export const PRODUCT_FRAMES = TOTAL_FRAMES;

const expo = Easing.bezier(0.16, 1, 0.3, 1);
const ex = (f: number, a: number, b: number, from = 0, to = 1) => tween(f, a, b, from, to, expo);
const DED = RUN.pf + RUN.esi + RUN.pt + RUN.tds;
const WHITE = '#FFFFFF';
const WIPE = 16;

type Pt = [number, number];
type Look = { bg: string; text: string; soft: string; dark: boolean };
const COBALT: Look = { bg: C.cobalt, text: WHITE, soft: C.ice, dark: true };
const NIGHT: Look = { bg: C.night, text: WHITE, soft: '#9AA6C8', dark: true };
const LIGHT: Look = { bg: C.bg, text: C.ink, soft: C.secondary, dark: false };
const PAPER: Look = { bg: WHITE, text: C.ink, soft: C.secondary, dark: false };

/** Where the headline and the app fragment sit, wide and tall. */
const LAY = {
  wide: { hx: 150, hy: 330, hw: 700, hs: 84, fx: 1335, fy: 540, fw: 860, W: 1920, H: 1080, k: 1 },
  tall: { hx: 90, hy: 210, hw: 900, hs: 96, fx: 540, fy: 1110, fw: 860, W: 1080, H: 1920, k: 1.17 },
};
type Lay = (typeof LAY)['wide'];
const useLayout = () => {
  const f = useFormat();
  const G = f.landscape ? LAY.wide : LAY.tall;
  return { ...f, ...G, G };
};

// Geometry shared by the scenes and by the next scene's opening circle.
const RUN_H = (l: Lay) => (l === LAY.wide ? 560 : 620);
const DED_ROW = 112, DED_TOP = 46, DED_TOTAL = DED_TOP + 4 * DED_ROW + 30, DED_H = DED_TOTAL + 150;
const LEAVE_H = 640;
const leaveBtn = (l: Lay): Pt => {
  const w = (l.fw - 130) / 2;
  return [l.fx - l.fw / 2 + 54 + 1.5 * w + 22, l.fy + LEAVE_H / 2 - 50 - 56];
};
/** Deductions: centred under a centred headline on the wide format; the usual place on the tall one. */
const dedGeo = (l: Lay) => (l === LAY.wide ? { cx: 960, cy: 625, w: 1100 } : { cx: l.fx, cy: l.fy, w: 790 });
const DL_ROW = 128, DL_HEAD = 96, DL_H = DL_HEAD + 4 * DL_ROW + 24;
/** Deadlines: a full-width list under a one-line headline on the wide format. */
const dlGeo = (l: Lay) => (l === LAY.wide ? { cx: 960, cy: 595, w: 1620 } : { cx: l.fx, cy: l.fy, w: 820 });
const dlBtn = (l: Lay): Pt => { const g = dlGeo(l); return [g.cx + g.w / 2 - 128, g.cy - DL_H / 2 + DL_HEAD + DL_ROW * 1.5]; };
const phoneGeo = (l: Lay) => {
  const ph = l === LAY.wide ? 1500 : 1900;
  const s = ph / 2400;
  return { ph, s, px: l.fx - (ph * 0.45) / 2, top: l === LAY.wide ? 190 : 620 };
};
const PRICE_Y = (l: Lay) => (l === LAY.wide ? 420 : 820);

/** Where each scene's closing tick lands; the next scene opens from there. */
const tickPos = (key: string, l: Lay): Pt => {
  const p = rawTick(key, l);
  if (!['run', 'deduct', 'leave', 'deadline'].includes(key)) return p;
  return [l.fx + l.k * (p[0] - l.fx), l.fy + l.k * (p[1] - l.fy)];
};
const rawTick = (key: string, l: Lay): Pt => {
  switch (key) {
    case 'run': return [l.fx + l.fw / 2 - 110, l.fy + RUN_H(l) / 2 - 96];
    case 'deduct': { const g = dedGeo(l); return [g.cx + g.w / 2, g.cy - DED_H / 2 + DED_TOTAL + 58]; }
    case 'payslip': { const g = phoneGeo(l); return [g.px + 930 * g.s, g.top + 440 * g.s]; }
    case 'leave': { const [x, y] = leaveBtn(l); return [x + (l.fw - 130) / 4 - 20, y - 56]; }
    case 'deadline': { const [x, y] = dlBtn(l); return [x - 50, y]; }
    case 'price': return [l.W / 2 + (l === LAY.wide ? 400 : 345), PRICE_Y(l) - 60];
    default: return [l.W / 2, l.H / 2];
  }
};

// ---------------------------------------------------------------------------------------------------------------
// identity pieces

/**
 * Solid brand field with a soft light from the top left: no photos, no textures. On the night field two pools of
 * light drift slowly (cobalt behind the app, ice at a corner) and a faint horizon line gives the floor some depth.
 */
const Field: React.FC<{ look: Look; glow?: Pt }> = ({ look, glow }) => {
  const f = useCurrentFrame();
  const { W: w, H: h } = useFormat();
  const night = look === NIGHT;
  const gx = (glow?.[0] ?? w * 0.68) + Math.sin(f / 40) * w * 0.03;
  const gy = (glow?.[1] ?? h * 0.55) + Math.cos(f / 52) * h * 0.03;
  return (
    <AbsoluteFill style={{ background: night ? `linear-gradient(160deg, #141D45 0%, ${C.night} 55%, #070A18 100%)` : look.bg }}>
      <AbsoluteFill style={{ background: `radial-gradient(120% 90% at 15% 0%, ${look.dark ? 'rgba(255,255,255,0.10)' : 'rgba(35,80,232,0.05)'}, transparent 60%)` }} />
      {night && (
        <>
          <AbsoluteFill style={{ background: `radial-gradient(${w * 0.55}px ${h * 0.5}px at ${gx}px ${gy}px, rgba(35,80,232,0.55), rgba(35,80,232,0.18) 45%, transparent 75%)` }} />
          <AbsoluteFill style={{ background: `radial-gradient(${w * 0.35}px ${h * 0.3}px at ${w * 0.08 + Math.sin(f / 60) * 40}px ${h * 0.95}px, rgba(169,231,255,0.16), transparent 70%)` }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: h * 0.86, height: 1, background: 'linear-gradient(90deg, transparent, rgba(169,231,255,0.22), transparent)' }} />
        </>
      )}
    </AbsoluteFill>
  );
};

/** The done tick: a disc that springs open, a check that draws, a ring that spreads and fades. */
const Tick: React.FC<{ at: number; x: number; y: number; size?: number; on: 'cobalt' | 'white' }> = ({ at, x, y, size = 76, on }) => {
  const f = useCurrentFrame();
  if (f < at) return null;
  const s = ex(f, at, at + 10);
  const d = ex(f, at + 3, at + 14);
  const ring = ex(f, at + 2, at + 26);
  const disc = on === 'cobalt' ? C.cobalt : WHITE;
  const mark = on === 'cobalt' ? WHITE : C.cobalt;
  return (
    <div style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size }}>
      <div style={{ position: 'absolute', inset: -size * 0.6 * ring, borderRadius: 999, border: `${3}px solid ${disc}`, opacity: 0.5 * (1 - ring) }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: 999, background: disc, scale: String(s), boxShadow: '0 10px 30px rgba(10,20,70,0.25)' }} />
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', inset: 0 }}>
        <path d="M6.5 12.5 L10.5 16.5 L17.5 8.5" fill="none" stroke={mark} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={18} strokeDashoffset={18 * (1 - d)} />
      </svg>
    </div>
  );
};

/** The next scene opens out of the previous scene's tick. */
const Open: React.FC<{ from?: Pt; children: React.ReactNode }> = ({ from, children }) => {
  const f = useCurrentFrame();
  const { W: w, H: h } = useFormat();
  if (!from) return <AbsoluteFill>{children}</AbsoluteFill>;
  const far = Math.hypot(Math.max(from[0], w - from[0]), Math.max(from[1], h - from[1]));
  const r = interpolate(f, [0, WIPE], [0, far], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.7, 0, 0.3, 1) });
  return <AbsoluteFill style={{ clipPath: f >= WIPE ? undefined : `circle(${r}px at ${from[0]}px ${from[1]}px)` }}>{children}</AbsoluteFill>;
};

/** Small label over the headline, with the tick glyph: the brand's signature. */
const Eyebrow: React.FC<{ text: string; at: number; look: Look; size: number }> = ({ text, at, look, size }) => {
  const f = useCurrentFrame();
  const a = ex(f, at, at + 16);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.5, fontFamily: FONT, fontWeight: 600, fontSize: size, letterSpacing: size * 0.16, color: look.dark ? look.soft : C.cobalt, opacity: a, translate: `${(1 - a) * -20}px 0px`, marginBottom: size * 1.1 }}>
      <svg width={size * 1.3} height={size * 1.3} viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill={look.dark ? 'rgba(255,255,255,0.16)' : 'rgba(35,80,232,0.12)'} /><path d="M6.5 12.5 L10.5 16.5 L17.5 8.5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
      {text}
    </div>
  );
};

/** Headline: each word rises out of a mask, in order. */
const Headline: React.FC<{ lines: string[]; at: number; look: Look; eyebrow: string; box?: { x: number; y: number; w: number; size: number; center?: boolean } }> = ({ lines, at, look, eyebrow, box }) => {
  const f = useCurrentFrame();
  const L0 = useLayout();
  const L = box ? { ...L0, hx: box.x, hy: box.y, hw: box.w, hs: box.size } : L0;
  let k = 0;
  return (
    <div style={{ position: 'absolute', left: L.hx, top: L.hy, width: L.hw, fontFamily: FONT, ...(box?.center ? { display: 'flex', flexDirection: 'column', alignItems: 'center' } : {}) }}>
      <Eyebrow text={eyebrow} at={at} look={look} size={L.landscape ? 24 : 30} />
      {lines.map((line, li) => (
        <div key={li} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: box?.center ? 'center' : undefined, columnGap: L.hs * 0.26, fontSize: L.hs, fontWeight: 600, lineHeight: 1.08, letterSpacing: '-0.035em', color: look.text }}>
          {line.split(' ').map((word) => {
            const a = ex(f, at + 3 + k * 3, at + 21 + k++ * 3);
            return (
              <span key={word + k} style={{ display: 'inline-block', overflow: 'hidden', paddingBottom: L.hs * 0.12, marginBottom: -L.hs * 0.12 }}>
                <span style={{ display: 'inline-block', translate: `0px ${(1 - a) * 110}%`, opacity: Math.min(1, a * 2) }}>{word}</span>
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** The app fragment: rises in at `at`, then drifts slowly closer for the rest of the scene. */
const Frag: React.FC<{ at: number; len: number; w: number; c?: Pt; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, len, w, c, children, style }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const a = ex(f, at, at + 24);
  const push = 1 + 0.035 * tween(f, at, len, 0, 1, easeInOut);
  const [x, y] = c ?? [L.fx, L.fy];
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y, width: w, translate: `0px calc(-50% + ${(1 - a) * 70}px)`, scale: String((0.94 + 0.06 * a) * push), opacity: a, ...style }}>{children}</div>
  );
};

/** A mouse pointer that glides between points and presses. */
const Pointer: React.FC<{ path: [number, number, number][]; press?: number[]; show: [number, number] }> = ({ path, press = [], show }) => {
  const f = useCurrentFrame();
  if (f < show[0] || f > show[1]) return null;
  let x = path[0][1];
  let y = path[0][2];
  for (let i = 1; i < path.length; i++) {
    const [t0] = path[i - 1];
    const [t1, x1, y1] = path[i];
    const p = ex(f, t0, t1);
    x += (x1 - x) * (f >= t1 ? 1 : p);
    y += (y1 - y) * (f >= t1 ? 1 : p);
  }
  const down = press.reduce((m, p) => Math.max(m, tween(f, p - 3, p) * (1 - tween(f, p + 1, p + 7))), 0);
  const o = Math.min(ex(f, show[0], show[0] + 6), 1 - tween(f, show[1] - 6, show[1]));
  return (
    <svg width={46} height={46} viewBox="0 0 24 24" style={{ position: 'absolute', left: x - 6, top: y - 3, opacity: o, scale: String(1 - 0.14 * down), transformOrigin: '6px 3px', filter: 'drop-shadow(0 6px 10px rgba(10,20,60,0.35))' }}>
      <path d="M5 2 L5 19 L9.5 15 L12.5 21.5 L15 20.4 L12.2 14 L18.5 14 Z" fill={WHITE} stroke={C.ink} strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
};

/** On the tall format the app fragment, its pointer and its tick are shown larger, around the fragment's centre. */
const Zoom: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const L = useLayout();
  if (L.k === 1) return <>{children}</>;
  return <AbsoluteFill style={{ scale: String(L.k), transformOrigin: `${L.fx}px ${L.fy}px` }}>{children}</AbsoluteFill>;
};

/** Press ripple where a button is tapped. */
const Ripple: React.FC<{ at: number; x: number; y: number; color?: string }> = ({ at, x, y, color = WHITE }) => {
  const f = useCurrentFrame();
  if (f < at || f > at + 20) return null;
  const p = ex(f, at, at + 20);
  return <div style={{ position: 'absolute', left: x - 70 * p, top: y - 70 * p, width: 140 * p, height: 140 * p, borderRadius: 999, background: color, opacity: 0.35 * (1 - p) }} />;
};

const Pill: React.FC<{ text: string; tone: 'green' | 'amber' | 'grey' | 'blue'; size: number; style?: React.CSSProperties }> = ({ text, tone, size, style }) => {
  const t = { green: ['rgba(18,128,92,0.12)', C.success], amber: ['rgba(180,83,9,0.12)', C.warning], grey: ['#EEF1F7', C.secondary], blue: ['rgba(35,80,232,0.10)', C.cobalt] }[tone];
  return <span style={{ display: 'inline-block', fontSize: size, fontWeight: 600, padding: `${size * 0.3}px ${size * 0.7}px`, borderRadius: 999, background: t[0], color: t[1], whiteSpace: 'nowrap', ...style }}>{text}</span>;
};

const card: React.CSSProperties = { background: WHITE, borderRadius: 40, boxShadow: '0 40px 120px rgba(5,10,40,0.28), 0 6px 18px rgba(5,10,40,0.10)', fontFamily: FONT, color: C.ink };

// ---------------------------------------------------------------------------------------------------------------
// scenes. Each takes `from`, the point its opening circle grows from (the last scene's tick), and reports its own
// tick point through tickPos so the next scene can open from it.

type SceneProps = { from?: Pt; len: number };

/** 1. Hook: one press on Run payroll becomes the month's run, generated and approved. */
const RunScene: React.FC<SceneProps> = ({ from }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const click = 12;
  const morph = ex(f, click + 2, click + 24);
  const gen = wf(0, W.done);
  const ok = wf(0, W.clicks);
  const tickAt = ok + 10;
  const cw = L.fw;
  const ch = RUN_H(L.G);
  // the hook: a giant Run payroll button in the middle of the frame, pressed inside the first half second
  const bw = L.landscape ? 980 : 760;
  const bh = L.landscape ? 236 : 190;
  const w = bw + (cw - bw) * morph;
  const h = bh + (ch - bh) * morph;
  const sx = L.fx + (L.W / 2 - L.fx) / L.k;
  const sy = L.fy + (L.H / 2 - L.fy) / L.k;
  const cx = sx + (L.fx - sx) * morph;
  const cy = sy + (L.fy - sy) * morph;
  const count = ex(f, click + 10, click + 46);
  const tick = rawTick('run', L.G);
  const step = (label: string, at: number) => {
    const a = ex(f, at, at + 12);
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 30, fontWeight: 600, color: a > 0.5 ? C.ink : C.tertiary }}>
        <svg width={34} height={34} viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill={a > 0.5 ? 'rgba(18,128,92,0.12)' : '#EEF1F7'} /><path d="M6.5 12.5 L10.5 16.5 L17.5 8.5" fill="none" stroke={C.success} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={18} strokeDashoffset={18 * (1 - a)} /></svg>
        {label}
      </div>
    );
  };
  return (
    <Open from={from}>
      <Field look={COBALT} />
      <Headline lines={['Payroll in', 'a few clicks.']} at={click + 10} look={COBALT} eyebrow="PAYROLL" />
      <Zoom>
      <div style={{ position: 'absolute', left: cx - w / 2, top: cy - h / 2, width: w, height: h, ...card, borderRadius: 75 - 35 * morph, overflow: 'hidden', scale: String(1 - 0.04 * tween(f, click - 3, click) * (1 - tween(f, click + 1, click + 6))) }}>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: h * 0.42, fontWeight: 600, letterSpacing: '-0.03em', color: C.cobalt, opacity: 1 - tween(f, click + 2, click + 8) }}>Run payroll</div>
        <div style={{ position: 'absolute', left: 0, top: 0, width: cw, height: ch, padding: '48px 56px', boxSizing: 'border-box', opacity: tween(f, click + 10, click + 22) }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 30, color: C.secondary }}>Payroll · December 2026</span>
            <Pill text="12 employees" tone="blue" size={24} />
          </div>
          <div style={{ fontSize: 30, color: C.secondary, marginTop: 40 }}>Net pay</div>
          <div style={{ fontSize: 122, fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>{inr(RUN.net * count)}</div>
          <div style={{ display: 'flex', gap: 60, marginTop: 30, paddingTop: 28, borderTop: `2px solid ${C.border}` }}>
            <div><div style={{ fontSize: 24, color: C.secondary }}>Gross pay</div><div style={{ fontSize: 40, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{inr(RUN.gross * count)}</div></div>
            <div><div style={{ fontSize: 24, color: C.secondary }}>Deductions</div><div style={{ fontSize: 40, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{inr(DED * count)}</div></div>
          </div>
          <div style={{ display: 'flex', gap: 40, marginTop: L.landscape ? 34 : 64 }}>
            {step('Generated', gen)}
            {step('Approved', ok)}
          </div>
        </div>
      </div>
      <Ripple at={click} x={sx + 60} y={sy + 30} color={C.cobalt} />
      {f >= click && f < click + 22 && (() => {
        const p = ex(f, click, click + 22);
        return <div style={{ position: 'absolute', left: sx - bw / 2, top: sy - bh / 2, width: bw, height: bh, borderRadius: 75, border: '4px solid #FFFFFF', scale: `${1 + 0.18 * p} ${1 + 0.45 * p}`, opacity: 0.7 * (1 - p) }} />;
      })()}
      <Pointer path={[[0, sx + 420, sy + 330], [click - 2, sx + 60, sy + 30]]} press={[click]} show={[0, click + 10]} />
      <Tick at={tickAt} x={tick[0]} y={tick[1]} on="cobalt" />
      </Zoom>
    </Open>
  );
};

/** 2. Every statutory deduction lands on the word that names it, then adds up. */
const DeductScene: React.FC<SceneProps> = ({ from, len }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const rows: [string, string, number, number, string][] = [
    ['PF', 'Provident Fund', RUN.pf, wf(1, W.pf), C.cobalt],
    ['ESI', 'Employee State Insurance', RUN.esi, wf(1, W.esi), '#12A3B8'],
    ['PT', 'Professional tax', RUN.pt, wf(1, W.professional), C.warning],
    ['TDS', 'Income tax at source', RUN.tds, wf(1, W.tds), '#7C4DDB'],
  ];
  const sum = wf(1, W.worked);
  const all = wf(1, W.every);
  const tickAt = wf(1, W.salary) + 8;
  const rowH = DED_ROW;
  const top = DED_TOP;
  const totalY = DED_TOTAL;
  const ch = DED_H;
  const tick = rawTick('deduct', L.G);
  const line = ex(f, sum, sum + 18);
  const running = rows.reduce((s, r) => s + r[2] * ex(f, r[3], r[3] + 14), 0);
  const g = dedGeo(L.G);
  // camera: an extreme close-up on the first figure, pulling back as each deduction lands, to the whole card on TDS
  const cam = interpolate(f, [0, rows[0][3] + 4, rows[3][3] + 14], L.landscape ? [2.1, 1.85, 1] : [1.25, 1.18, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.2, 1) });
  const headAt = rows[3][3] - 6;
  return (
    <Open from={from}>
      <Field look={NIGHT} glow={[g.cx, g.cy]} />
      {L.landscape
        ? <Headline lines={['Every deduction, worked out.']} at={headAt} look={NIGHT} eyebrow="STATUTORY" box={{ x: 260, y: 78, w: 1400, size: 70, center: true }} />
        : <Headline lines={['Every deduction,', 'worked out.']} at={headAt} look={NIGHT} eyebrow="STATUTORY" />}
      <Zoom>
      <Frag at={WIPE - 6} len={len} w={g.w} c={[g.cx, g.cy]}>
        <div style={{ ...card, height: ch, position: 'relative', overflow: 'hidden', scale: String(cam), transformOrigin: `${L.landscape ? 60 : 55}% ${((top + 34 + rowH / 2) / ch) * 100}%` }}>
          <div style={{ position: 'absolute', left: 56, top: 26, fontSize: 26, color: C.secondary }}>December 2026 · deductions</div>
          {rows.map(([code, name, amt, at, color], i) => {
            const a = ex(f, at, at + 16);
            return (
              <div key={code} style={{ position: 'absolute', left: 40, right: 40, top: top + 34 + i * rowH, height: rowH - 16, display: 'flex', alignItems: 'center', gap: 26, padding: '0 22px', borderRadius: 24, background: `rgba(35,80,232,${0.07 * (1 - tween(f, at + 10, at + 30))})`, opacity: a, translate: `${(1 - a) * 80}px 0px` }}>
                <div style={{ width: 84, height: 60, borderRadius: 16, background: color, color: WHITE, display: 'grid', placeItems: 'center', fontSize: 26, fontWeight: 600 }}>{code}</div>
                <div style={{ fontSize: 34, fontWeight: 600, flex: 1 }}>{name}</div>
                <div style={{ fontSize: 42, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{inr(amt * ex(f, at, at + 14))}</div>
              </div>
            );
          })}
          <div style={{ position: 'absolute', left: 62, right: 62, top: totalY + 10, height: 4, borderRadius: 4, background: C.border }}>
            <div style={{ width: `${line * 100}%`, height: '100%', borderRadius: 4, background: C.cobalt }} />
          </div>
          <div style={{ position: 'absolute', left: 62, right: 62, top: totalY + 34, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', opacity: ex(f, sum, sum + 14) }}>
            <div>
              <div style={{ fontSize: 34, fontWeight: 600 }}>Total deductions</div>
              <div style={{ fontSize: 24, color: C.secondary, marginTop: 4, opacity: ex(f, all, all + 12) }}>Worked out for all 12 salaries</div>
            </div>
            <div style={{ fontSize: 58, fontWeight: 600, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', color: C.cobalt }}>{inr(Math.max(running, DED * ex(f, sum, sum + 10)))}</div>
          </div>
        </div>
      </Frag>
      <Tick at={tickAt} x={tick[0]} y={tick[1]} size={70} on="cobalt" />
      </Zoom>
    </Open>
  );
};

/** 3. The payslip reaches the employee's phone: notification, tap, take-home. */
const PayslipScene: React.FC<SceneProps> = ({ from }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const arrive = wf(2, W.payslips) + 2;
  const tap = wf(2, W.land) + 2;
  const open = tap + 4;
  const { ph, s, px, top } = phoneGeo(L.G);
  const rise = ex(f, 0, 22);
  const py = top + (1 - rise) * 260;
  const swap = tween(f, open, open + 8);
  const tickAt = open + 26;
  const tick = tickPos('payslip', L.G);
  return (
    <Open from={from}>
      <Field look={COBALT} />
      <Headline lines={['Payslips on', 'every phone.']} at={4} look={COBALT} eyebrow="SELF-SERVICE" />
      <Phone x={px} y={py} h={ph}>
        <div style={{ position: 'absolute', inset: 0, opacity: 1 - swap }}><NotificationsScreen frame={f} arriveAt={arrive} pressAt={tap} /></div>
        <div style={{ position: 'absolute', inset: 0, opacity: swap }}><PayslipScreen frame={f} at={open} /></div>
      </Phone>
      <Ripple at={tap} x={px + 540 * s} y={py + 420 * s} color={C.cobalt} />
      <Pointer path={[[arrive, px + 820 * s, py + 900 * s], [tap - 2, px + 560 * s, py + 430 * s]]} press={[tap]} show={[arrive, tap + 10]} />
      <Tick at={tickAt} x={tick[0]} y={tick[1]} size={70} on="white" />
    </Open>
  );
};

/** 4. A manager approves a half-day in one tap. */
const LeaveScene: React.FC<SceneProps> = ({ from, len }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const tapAt = wf(3, W.approve) + 4;
  const ok = ex(f, tapAt + 1, tapAt + 10);
  const tickAt = wf(3, W.tap) + 2;
  const ch = LEAVE_H;
  const [bx, by] = leaveBtn(L.G);
  const tick = rawTick('leave', L.G);
  return (
    <Open from={from}>
      <Field look={LIGHT} />
      <Headline lines={['Leave, approved', 'in one tap.']} at={4} look={LIGHT} eyebrow="LEAVE" />
      <Zoom>
      <Frag at={6} len={len} w={L.fw}>
        <div style={{ ...card, height: ch, padding: '50px 54px', boxSizing: 'border-box', position: 'relative', boxShadow: '0 40px 100px rgba(18,26,51,0.14), 0 4px 14px rgba(18,26,51,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
            <div style={{ width: 96, height: 96, borderRadius: 99, background: '#FBE7D6', display: 'grid', placeItems: 'center', fontSize: 36, fontWeight: 600, color: '#A4561A' }}>AR</div>
            <div style={{ flex: 1 }}><div style={{ fontSize: 40, fontWeight: 600 }}>{LEAVE.name}</div><div style={{ fontSize: 28, color: C.secondary }}>{LEAVE.code}</div></div>
            <Pill text={ok > 0.5 ? 'Approved' : 'Pending'} tone={ok > 0.5 ? 'green' : 'amber'} size={24} />
          </div>
          <div style={{ fontSize: 50, fontWeight: 600, marginTop: 40, letterSpacing: '-0.02em' }}>{LEAVE.kind} · {LEAVE.days}</div>
          <div style={{ fontSize: 32, color: C.secondary, marginTop: 6 }}>{LEAVE.when}</div>
          <div style={{ fontSize: 30, color: C.secondary, background: C.bg, borderRadius: 22, padding: '22px 28px', marginTop: 28 }}>{LEAVE.reason}</div>
          <div style={{ position: 'absolute', left: 54, right: 54, bottom: 50, display: 'flex', gap: 22, height: 112 }}>
            <div style={{ flex: 1, borderRadius: 99, background: '#FDE7E8', display: 'grid', placeItems: 'center', fontSize: 36, fontWeight: 600, color: C.danger, opacity: 1 - 0.7 * ok }}>Reject</div>
            <div style={{ flex: 1, borderRadius: 99, background: ok > 0.5 ? C.success : C.cobalt, display: 'grid', placeItems: 'center', fontSize: 36, fontWeight: 600, color: WHITE, scale: String(1 - 0.05 * tween(f, tapAt - 3, tapAt) * (1 - tween(f, tapAt + 1, tapAt + 7))) }}>{ok > 0.5 ? 'Approved' : 'Approve'}</div>
          </div>
        </div>
      </Frag>
      <Pointer path={[[10, bx + 220, by + 200], [tapAt - 2, bx + 10, by + 4]]} press={[tapAt]} show={[10, tapAt + 12]} />
      <Ripple at={tapAt} x={bx} y={by} />
      <Tick at={tickAt} x={tick[0]} y={tick[1]} size={70} on="cobalt" />
      </Zoom>
    </Open>
  );
};

/** 5. The month's statutory deadlines on one list; TDS is marked filed. */
const DUE5: { d: string; m: string; title: string; area: string; law: string; status: 'due' | 'up'; auto?: boolean }[] = [
  { d: '07', m: 'JAN', title: 'Pay Dec 2026 salaries', area: 'Wages', law: 'Code on Wages s.17(1): before the 7th', status: 'due', auto: true },
  { d: '07', m: 'JAN', title: 'Deposit TDS on Dec 2026 salaries', area: 'Income tax', law: 'Income-tax: by the 7th (March: 30 April)', status: 'due' },
  { d: '15', m: 'JAN', title: 'File EPF ECR & pay contributions for Dec 2026', area: 'EPF', law: 'EPF scheme: 15th of next month', status: 'up' },
  { d: '15', m: 'JAN', title: 'Pay ESI contributions for Dec 2026', area: 'ESI', law: 'ESI: 15th of next month', status: 'up' },
];
const DeadlineScene: React.FC<SceneProps> = ({ from, len }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const first = wf(4, W.filing);
  const pressAt = wf(4, W.tracked) + 2;
  const done = ex(f, pressAt + 1, pressAt + 10);
  const tickAt = wf(4, W.place) + 4;
  const rowH = DL_ROW;
  const head = DL_HEAD;
  const ch = DL_H;
  const [bx, by] = dlBtn(L.G);
  const tick = rawTick('deadline', L.G);
  const g = dlGeo(L.G);
  // camera: the list arrives tilted back like a table top and rights itself before the press
  const tilt = interpolate(f, [0, pressAt - 6], [22, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.3, 0, 0.2, 1) });
  const lift = interpolate(f, [0, pressAt - 6], [L.landscape ? 1.12 : 1.04, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.3, 0, 0.2, 1) });
  return (
    <Open from={from}>
      <Field look={NIGHT} glow={[g.cx, g.cy + 120]} />
      {L.landscape
        ? <Headline lines={['Every deadline, in one place.']} at={4} look={NIGHT} eyebrow="COMPLIANCE" box={{ x: 150, y: 70, w: 1620, size: 64 }} />
        : <Headline lines={['Every deadline,', 'in one place.']} at={4} look={NIGHT} eyebrow="COMPLIANCE" />}
      <Zoom>
      <Frag at={WIPE - 6} len={len} w={g.w} c={[g.cx, g.cy]} style={{ perspective: 2200 }}>
        <div style={{ ...card, height: ch, overflow: 'hidden', position: 'relative', transform: `rotateX(${tilt}deg) scale(${lift})`, transformOrigin: '50% 30%' }}>
          <div style={{ height: head, display: 'flex', alignItems: 'center', padding: '0 44px', borderBottom: `2px solid ${C.border}`, gap: 18 }}>
            <span style={{ fontSize: 36, fontWeight: 600 }}>Compliance</span>
            <span style={{ fontSize: 26, color: C.secondary }}>January 2027</span>
            <span style={{ marginLeft: 'auto' }}><Pill text="0 overdue" tone="grey" size={22} /></span>
          </div>
          {DUE5.map((r, i) => {
            const a = ex(f, first + i * 4, first + i * 4 + 16);
            const isTds = i === 1;
            return (
              <div key={i} style={{ height: rowH, display: 'flex', alignItems: 'center', gap: 26, padding: '0 44px', borderBottom: i < 3 ? `1.5px solid ${C.border}` : 'none', opacity: a, translate: `0px ${(1 - a) * 40}px`, background: isTds ? `rgba(18,128,92,${0.07 * done})` : undefined }}>
                <div style={{ width: 74, textAlign: 'center', lineHeight: 1 }}><div style={{ fontSize: 40, fontWeight: 600 }}>{r.d}</div><div style={{ fontSize: 18, fontWeight: 600, color: C.tertiary, letterSpacing: 2, marginTop: 6 }}>{r.m}</div></div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.2 }}>{r.title}</div>
                  <div style={{ fontSize: 22, color: C.tertiary, marginTop: 4 }}>{L.landscape ? (r.auto ? 'Tracked automatically' : r.law) : `${r.area}${r.auto ? ' · Tracked automatically' : ''}`}</div>
                </div>
                {L.landscape && <div style={{ width: 200, fontSize: 26, color: C.secondary }}>{r.area}</div>}
                <div style={{ width: 210, display: 'flex', justifyContent: 'flex-end' }}>
                  {isTds && done < 0.5 ? (
                    <span style={{ fontSize: 24, fontWeight: 600, color: C.cobalt, border: `2px solid ${C.cobalt}`, borderRadius: 14, padding: '10px 18px', scale: String(1 - 0.06 * tween(f, pressAt - 3, pressAt) * (1 - tween(f, pressAt + 1, pressAt + 6))) }}>Mark filed</span>
                  ) : isTds ? <Pill text="Done" tone="green" size={24} /> : <Pill text={r.status === 'due' ? 'Due this week' : 'Upcoming'} tone={r.status === 'due' ? 'amber' : 'grey'} size={22} />}
                </div>
              </div>
            );
          })}
        </div>
      </Frag>
      <Pointer path={[[first + 10, bx + 160, by + 220], [pressAt - 2, bx + 8, by + 4]]} press={[pressAt]} show={[first + 10, pressAt + 12]} />
      <Tick at={tickAt} x={tick[0]} y={tick[1]} size={64} on="cobalt" />
      </Zoom>
    </Open>
  );
};

/** 6. The offer, in type alone. */
const PriceScene: React.FC<SceneProps> = ({ from }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const free = wf(5, W.free);
  const ten = wf(5, W.ten) - 4;
  const sub = wf(5, W.employees) + 6;
  const a = ex(f, free - 2, free + 16);
  const b = ex(f, ten, ten + 16);
  const c = ex(f, sub, sub + 16);
  const big = L.landscape ? 300 : 260;
  const cy = PRICE_Y(L.G);
  const tickAt = sub + 8;
  const tick = tickPos('price', L.G);
  return (
    <Open from={from}>
      <Field look={COBALT} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: cy - big * 0.62, textAlign: 'center', fontFamily: FONT, color: WHITE }}>
        <div style={{ fontSize: L.landscape ? 52 : 50, fontWeight: 600, color: C.ice, letterSpacing: 8, opacity: ex(f, 2, 16), translate: `0px ${(1 - ex(f, 2, 16)) * 24}px` }}>PAYROLL IS</div>
        <div style={{ fontSize: big, fontWeight: 600, letterSpacing: '-0.06em', lineHeight: 1, opacity: a, scale: String(0.9 + 0.1 * a), translate: `0px ${(1 - a) * 40}px` }}>Free</div>
        <div style={{ fontSize: L.landscape ? 72 : 64, fontWeight: 600, letterSpacing: '-0.03em', marginTop: 10, opacity: b, translate: `0px ${(1 - b) * 30}px`, padding: '0 60px' }}>for up to 10 employees.</div>
        <div style={{ fontSize: L.landscape ? 34 : 36, color: C.ice, marginTop: 40, opacity: c, translate: `0px ${(1 - c) * 20}px`, padding: '0 80px', lineHeight: 1.35 }}>Bigger team? From ₹49 per employee a month, billed yearly.</div>
      </div>
      <Tick at={tickAt} x={tick[0]} y={tick[1]} size={86} on="white" />
    </Open>
  );
};

/** 7. The tick becomes the app icon; one action, one address. */
const EndScene: React.FC<SceneProps & { quick?: boolean }> = ({ from, quick }) => {
  const f = useCurrentFrame();
  const L = useLayout();
  const icon = L.landscape ? 200 : 230;
  const cx = L.W / 2;
  const cy = L.landscape ? 400 : 780;
  const i = ex(f, 4, 26);
  const word = ex(f, 18, 36);
  const btnAt = quick ? 30 : wf(6, W.startFree) + 4;
  const urlAt = quick ? 36 : wf(6, W.janta);
  const btn = ex(f, btnAt, btnAt + 16);
  const url = ex(f, urlAt, urlAt + 16);
  const press = quick ? 0 : tween(f, btnAt + 45, btnAt + 48) * (1 - tween(f, btnAt + 50, btnAt + 56));
  const push = 1 + 0.06 * tween(f, 16, 150, 0, 1, easeInOut);
  return (
    <Open from={from}>
      <Field look={PAPER} />
      <AbsoluteFill style={{ scale: String(push), transformOrigin: `${cx}px ${cy + 120}px` }}>
      <div style={{ position: 'absolute', left: cx - icon / 2 - (L.landscape ? 250 : 0) * word, top: cy - icon / 2 - (L.landscape ? 0 : 90) * word, scale: String(0.4 + 0.6 * i), opacity: Math.min(1, i * 3) }}>
        <AppIcon size={icon} progress={tween(f, 8, 34)} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: L.landscape ? cy - 62 : cy + 70, paddingLeft: L.landscape ? icon + 30 : 0, textAlign: 'center', fontFamily: FONT, fontSize: L.landscape ? 120 : 120, fontWeight: 600, letterSpacing: '-0.045em', color: C.ink, opacity: word, translate: `${L.landscape ? (1 - word) * 60 : 0}px ${L.landscape ? 0 : (1 - word) * 30}px` }}>
        Janta<span style={{ color: C.cobalt }}>HR</span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: L.landscape ? cy + 150 : cy + 260, textAlign: 'center', fontFamily: FONT, fontSize: L.landscape ? 34 : 38, color: C.secondary, opacity: word }}>HR and payroll for Indian teams</div>
      <div style={{ position: 'absolute', left: cx - 230, top: L.landscape ? cy + 240 : cy + 380, width: 460, height: 120, borderRadius: 999, background: C.cobalt, display: 'grid', placeItems: 'center', fontFamily: FONT, fontSize: 46, fontWeight: 600, color: WHITE, opacity: btn, translate: `0px ${(1 - btn) * 30}px`, scale: String(1 - 0.04 * press), boxShadow: '0 24px 60px rgba(35,80,232,0.35)' }}>Start free</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: L.landscape ? cy + 390 : cy + 540, textAlign: 'center', fontFamily: FONT, fontSize: L.landscape ? 40 : 42, fontWeight: 600, color: C.ink, opacity: url, letterSpacing: '-0.01em' }}>jantahr.devshipit.com</div>
      {/* three facts rise in under the address, so the close keeps moving while the sound logo plays */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: L.landscape ? cy + 478 : cy + 640, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 16, padding: '0 60px' }}>
        {['Free for up to 10 employees', 'PF, ESI, PT and TDS', 'Every deadline tracked'].map((t, k) => {
          const a = ex(f, urlAt + 10 + k * 6, urlAt + 28 + k * 6);
          return <span key={t} style={{ fontFamily: FONT, fontSize: L.landscape ? 26 : 30, fontWeight: 600, color: C.cobalt, background: 'rgba(35,80,232,0.08)', borderRadius: 999, padding: '12px 24px', opacity: a, translate: `0px ${(1 - a) * 24}px` }}>{t}</span>;
        })}
      </div>
      {!quick && <Pointer path={[[btnAt + 22, cx + 330, (L.landscape ? cy + 300 : cy + 440) + 240], [btnAt + 44, cx + 40, (L.landscape ? cy + 300 : cy + 440) + 10]]} press={[btnAt + 48]} show={[btnAt + 22, btnAt + 66]} />}
      {!quick && <Ripple at={btnAt + 48} x={cx + 40} y={L.landscape ? cy + 300 : cy + 440} />}
      </AbsoluteFill>
    </Open>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// assembly

const SCENES: { C: React.FC<SceneProps>; key: string }[] = [
  { C: RunScene, key: 'run' }, { C: DeductScene, key: 'deduct' }, { C: PayslipScene, key: 'payslip' }, { C: LeaveScene, key: 'leave' },
  { C: DeadlineScene, key: 'deadline' }, { C: PriceScene, key: 'price' }, { C: EndScene, key: 'end' },
];

const tickOf = (key: string, landscape: boolean): Pt => tickPos(key, landscape ? LAY.wide : LAY.tall);

const vol = (f: number) => {
  const t = f / 30;
  const speaking = LINE_AT.some((a, i) => t >= a - 0.1 && t <= a + (SEG[i][1] - SEG[i][0]) + 0.1);
  const end = TOTAL_FRAMES / 30;
  const fadeOut = interpolate(t, [end - 1.6, end], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fadeIn = interpolate(t, [0, 0.4], [0.5, 1], { extrapolateRight: 'clamp' });
  return (speaking ? 0.11 : 0.2) * fadeOut * fadeIn;
};

export const Product: React.FC<{ audio: boolean }> = ({ audio }) => {
  const { landscape } = useFormat();
  return (
    <AbsoluteFill style={{ background: C.cobalt }}>
      {SCENES.map(({ C: S, key }, i) => (
        <Sequence key={key} from={SCENE_AT[i]} durationInFrames={SCENE_LEN[i] + (i < 6 ? WIPE + 2 : 0)}>
          <S from={i ? tickOf(SCENES[i - 1].key, landscape) : undefined} len={SCENE_LEN[i]} />
        </Sequence>
      ))}
      {audio && (
        <>
          {LINE_AT.map((t, i) => (
            <Sequence key={`vo${i}`} from={Math.round(t * 30)} durationInFrames={Math.ceil((SEG[i][1] - SEG[i][0]) * 30) + 2}>
              <Audio src={staticFile(`product/vo-${i + 1}.mp3`)} />
            </Sequence>
          ))}
          <Audio src={staticFile('audio/music.mp3')} volume={vol} />
          {SFX.map((s, i) => (
            <Sequence key={`s${i}`} from={Math.max(0, s.at)}>
              <Audio src={staticFile(s.src)} volume={s.v} />
            </Sequence>
          ))}
          <Sequence from={SCENE_AT[6] + 3}>
            <Audio src={staticFile('product/sound-logo.mp3')} volume={0.55} />
          </Sequence>
        </>
      )}
    </AbsoluteFill>
  );
};

/** Frame (within its scene) at which each scene's tick lands; kept beside the scenes for the sound list. */
const wfTick = (i: number) => [wf(0, W.clicks) + 10, wf(1, W.salary) + 8, wf(2, W.land) + 32, wf(3, W.tap) + 2, wf(4, W.place) + 4, wf(5, W.employees) + 14, 4][i];

const SFX: { at: number; src: string; v: number }[] = [
  { at: 11, src: 'audio/sfx/tap.mp3', v: 0.55 },
  { at: SCENE_AT[2] + wf(2, W.land) + 1, src: 'audio/sfx/tap.mp3', v: 0.4 },
  { at: SCENE_AT[3] + wf(3, W.approve) + 3, src: 'audio/sfx/tap.mp3', v: 0.45 },
  { at: SCENE_AT[4] + wf(4, W.tracked) + 1, src: 'audio/sfx/tap.mp3', v: 0.4 },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ at: SCENE_AT[i] + wfTick(i), src: 'audio/sfx/chime.mp3', v: 0.18 })),
  ...[1, 2, 3, 4, 5, 6].map((i) => ({ at: SCENE_AT[i] - 2, src: 'audio/sfx/whoosh.mp3', v: 0.16 })),
];

// ---------------------------------------------------------------------------------------------------------------
// silent loop for the home page: hook, payslip, leave, deadlines, end card; no voice, no music.

const LOOP: { i: number; len: number }[] = [
  { i: 0, len: SCENE_LEN[0] }, { i: 2, len: SCENE_LEN[2] }, { i: 3, len: SCENE_LEN[3] }, { i: 4, len: SCENE_LEN[4] }, { i: 6, len: 96 },
];
export const LOOP_FRAMES = LOOP.reduce((s, l) => s + l.len, 0);

export const ProductLoop: React.FC = () => {
  const { landscape } = useFormat();
  let at = 0;
  return (
    <AbsoluteFill style={{ background: C.cobalt }}>
      {LOOP.map(({ i, len }, k) => {
        const from = at;
        at += len;
        const S = SCENES[i].C;
        const prev = k ? tickOf(SCENES[LOOP[k - 1].i].key, landscape) : undefined;
        return (
          <Sequence key={k} from={from} durationInFrames={len + (k < LOOP.length - 1 ? WIPE + 2 : 0)}>
            {i === 6 ? <EndScene from={prev} len={len} quick /> : <S from={prev} len={len} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
