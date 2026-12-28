/**
 * "Payday at a small shop": a ~50 s demo for small Indian business owners, told through Mr Sharma's electronics shop
 * in Pune and two of his twelve people. The app screens are JantaHR's real layouts (./screens.tsx) with the shop's
 * figures (./data.ts); the people and the shop are drawn (./art.tsx); every beat is timed to the word in the
 * voiceover (./timing.ts). Each scene has its own light and a camera that moves in 3D, and the vertical cut has its
 * own layout with a caption band below the action.
 */
import React from 'react';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { C, FONT, easeInOut, easeOut, tween } from '../theme';
import { AppIcon, Phone, Rings, Tap } from '../ui';
import { ANANYA, CAST, Face, Person, RAHUL, SHARMA, Shop } from './art';
import { RUN, SLIP, STAFF, inr } from './data';
import { ApprovalsScreen, CompliancePage, NotificationsScreen, PayrollPage, PayslipScreen, WebFrame } from './screens';
import { LINE_AT, LINE_LEN, LINES, TOTAL_FRAMES, lineFrame, wf } from './timing';

export const SMB_FRAMES = TOTAL_FRAMES;

// ---------------------------------------------------------------------------------------------------------------
// stage, camera, light

/** Portrait keeps its lower part for captions, above where WhatsApp and Reddit draw their own controls. */
const useStage = () => {
  const { width, height } = useVideoConfig();
  const landscape = width >= height;
  return { W: width, H: landscape ? height : 1380, FH: height, landscape };
};

/** Keyframed value: [frame, value] pairs, eased in and out, held at both ends. */
const kf = (f: number, pts: [number, number][]) => interpolate(f, pts.map((p) => p[0]), pts.map((p) => p[1]), { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut });

/** A 3D object in the scene: perspective, rotation and depth in one wrapper. */
const Obj: React.FC<{ x: number; y: number; rx?: number; ry?: number; rz?: number; s?: number; o?: number; blur?: number; origin?: string; children: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, rx = 0, ry = 0, rz = 0, s = 1, o = 1, blur = 0, origin = '50% 50%', children, style }) => (
  <div style={{ position: 'absolute', left: x, top: y, perspective: 2200, opacity: o, filter: blur ? `blur(${blur}px)` : undefined, ...style }}>
    <div style={{ transform: `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${s})`, transformOrigin: origin, transformStyle: 'preserve-3d' }}>{children}</div>
  </div>
);

type Light = 'night' | 'cobalt' | 'warm' | 'ice' | 'ink' | 'white';
const LIGHTS: Record<Light, { base: string; a: string; b: string }> = {
  night: { base: '#070B1A', a: 'rgba(255,190,110,0.22)', b: 'rgba(35,80,232,0.25)' },
  cobalt: { base: C.cobalt, a: 'rgba(169,231,255,0.35)', b: 'rgba(14,24,90,0.55)' },
  warm: { base: '#FBF4EA', a: 'rgba(255,196,128,0.45)', b: 'rgba(35,80,232,0.12)' },
  ice: { base: '#EAF4FF', a: 'rgba(169,231,255,0.8)', b: 'rgba(35,80,232,0.16)' },
  ink: { base: '#0B1022', a: 'rgba(35,80,232,0.45)', b: 'rgba(169,231,255,0.12)' },
  white: { base: '#F8F9FD', a: 'rgba(169,231,255,0.5)', b: 'rgba(35,80,232,0.08)' },
};

/** A scene's own light: a base colour and two soft lights that drift, plus a few out-of-focus specks for depth. */
const Bg: React.FC<{ light: Light; specks?: number }> = ({ light, specks = 6 }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const L = LIGHTS[light];
  const x = 30 + 12 * Math.sin(f / 70);
  const dark = light === 'night' || light === 'ink' || light === 'cobalt';
  return (
    <AbsoluteFill style={{ background: L.base, overflow: 'hidden' }}>
      <AbsoluteFill style={{ background: `radial-gradient(${width}px ${height * 0.9}px at ${x}% 20%, ${L.a}, transparent 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(${width * 0.8}px ${height * 0.8}px at ${100 - x}% 100%, ${L.b}, transparent 70%)` }} />
      {Array.from({ length: specks }).map((_, i) => {
        const r = 40 + ((i * 53) % 90);
        const px = ((i * 337 + f * (0.3 + (i % 3) * 0.15)) % (width + 200)) - 100;
        const py = ((i * 191) % height) + Math.sin((f + i * 40) / 50) * 20;
        return <div key={i} style={{ position: 'absolute', left: px, top: py, width: r, height: r, borderRadius: 99, background: dark ? 'rgba(169,231,255,0.10)' : 'rgba(35,80,232,0.07)', filter: 'blur(10px)' }} />;
      })}
    </AbsoluteFill>
  );
};

/** Words that land one by one, each on its own spoken frame. */
const Words: React.FC<{ parts: [string, number][]; size: number; color?: string; align?: 'left' | 'center'; style?: React.CSSProperties }> = ({ parts, size, color = C.ink, align = 'center', style }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ fontFamily: FONT, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.1, fontSize: size, color, textAlign: align, ...style }}>
      {parts.map(([w, at], i) => (
        <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', paddingBottom: 0.14 * size, marginBottom: -0.14 * size }}>
          <span style={{ display: 'inline-block', translate: `0px ${tween(f, at, at + 14, 0.9 * size, 0)}px`, opacity: tween(f, at, at + 8) }}>{w}&nbsp;</span>
        </span>
      ))}
    </div>
  );
};

/** A mouse pointer that glides to (x, y) and clicks at `at`, in the coordinates of whatever holds it. */
const Pointer: React.FC<{ from: [number, number]; to: [number, number]; at: number; size?: number; show?: [number, number] }> = ({ from, to, at, size = 34, show }) => {
  const f = useCurrentFrame();
  const t = tween(f, at - 22, at - 3, 0, 1, easeInOut);
  const press = tween(f, at - 3, at) * (1 - tween(f, at + 2, at + 8));
  const o = show ? tween(f, show[0], show[0] + 6) * (1 - tween(f, show[1], show[1] + 6)) : tween(f, at - 28, at - 22);
  const x = from[0] + (to[0] - from[0]) * t;
  const y = from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 40;
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: o, scale: String(1 - 0.15 * press), transformOrigin: '0 0', zIndex: 5 }}>
      <svg width={size} height={size * 1.4} viewBox="0 0 24 34"><path d="M2 2 L2 27 L8.5 21 L13 31 L17 29 L12.5 19.5 L21 19.5 Z" fill="#121A33" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /></svg>
      <div style={{ position: 'absolute', left: -size * 0.8, top: -size * 0.8, width: size * 1.6, height: size * 1.6, borderRadius: 99, border: `3px solid ${C.cobalt}`, opacity: 0.6 * (1 - tween(f, at, at + 16)), scale: String(0.3 + tween(f, at, at + 16)) }} />
    </div>
  );
};

/** Shows a scene between two frames, fading (or wiping from the centre) in and out. */
const SceneWindow: React.FC<{ from: number; to: number; children: React.ReactNode; fade?: number; wipe?: boolean }> = ({ from, to, children, fade = 10, wipe }) => {
  const f = useCurrentFrame();
  if (f < from - 1 || f > to + fade + 1) return null;
  const inP = from <= 0 ? 1 : tween(f, from, from + fade, 0, 1, easeInOut);
  const outP = 1 - tween(f, to, to + fade, 0, 1, easeInOut);
  return (
    <AbsoluteFill style={{ opacity: wipe ? outP : inP * outP, clipPath: wipe && inP < 1 ? `circle(${inP * 80}% at 50% 42%)` : undefined }}>{children}</AbsoluteFill>
  );
};

const count = (f: number, from: number, to: number, a: number, b: number) => Math.round(interpolate(f, [from, to], [a, b], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut }));

// ---------------------------------------------------------------------------------------------------------------
// 1. 10:40 PM at the shop: the spreadsheet

const Night: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, landscape } = useStage();
  const end = wf('with');
  const collapse = tween(f, end - 14, end + 4, 0, 1, easeInOut);
  const w = landscape ? 980 : 900;
  const rowH = landscape ? 56 : 58;
  const sx = landscape ? 800 : 90;
  const sy = landscape ? 270 : 400;
  const scroll = interpolate(f, [wf('very'), end], [0, rowH * 3], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut });
  const widths = [240, 140, 100, 100, 100, 100, 160].map((x) => x * (w / 980));
  return (
    <AbsoluteFill>
      <Bg light="night" specks={4} />
      {/* the shop behind, slowly coming closer */}
      <Obj x={landscape ? 360 : -360} y={landscape ? 100 : 380} s={kf(f, [[0, 1], [end, 1.06]])} blur={2.5} o={0.95}>
        <Shop width={landscape ? 2000 : 1800} night />
      </Obj>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(7,11,26,0.75) 0%, rgba(7,11,26,0.15) 40%, rgba(7,11,26,0.7) 100%)' }} />
      {/* the spreadsheet, glowing like a laptop at night */}
      <Obj x={sx} y={sy} ry={landscape ? kf(f, [[0, -22], [end, -10]]) : 0} rx={landscape ? 4 : kf(f, [[0, 16], [end, 6]])} s={1 - 0.85 * collapse} o={1 - collapse}
        origin={landscape ? '0% 50%' : '50% 0%'} style={{ translate: `${collapse * (W / 2 - sx - w / 2)}px ${collapse * (H * 0.3 - sy)}px` }}>
        <div style={{ width: w, background: '#F5F7FF', borderRadius: 18, overflow: 'hidden', boxShadow: '0 0 90px rgba(169,231,255,0.35), 0 40px 100px rgba(0,0,0,0.5)', fontFamily: FONT }}>
          <div style={{ display: 'flex', background: '#DDE3F3', fontWeight: 600, fontSize: 24, color: C.secondary, height: rowH, alignItems: 'center' }}>
            {['Employee', 'Gross', 'PF', 'ESI', 'PT', 'TDS', 'Net'].map((h, i) => <div key={h} style={{ width: widths[i], paddingLeft: 18 }}>{h}</div>)}
          </div>
          <div style={{ height: rowH * (landscape ? 8 : 9), overflow: 'hidden' }}>
            <div style={{ translate: `0px ${-scroll}px` }}>
              {STAFF.map((st, r) => (
                <div key={st.name} style={{ display: 'flex', height: rowH, alignItems: 'center', fontSize: 25, color: C.ink, borderTop: `1px solid #DDE3F3`, opacity: tween(f, 4 + r * 3, 12 + r * 3) }}>
                  {[st.name, inr(st.gross), '?', '?', '?', '?', '?'].map((c, i) => (
                    <div key={i} style={{ width: widths[i], paddingLeft: 18, color: c === '?' ? C.danger : C.ink, fontWeight: c === '?' ? 600 : 400 }}>{c}</div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </Obj>
      {/* Mr Sharma, tired, in front */}
      <div style={{ position: 'absolute', left: landscape ? 70 : -10, top: landscape ? 560 : 920, opacity: 1 - collapse }}>
        <Person look={SHARMA} size={landscape ? 440 : 400} mood="tired" seed={1} />
      </div>
      <div style={{ position: 'absolute', left: landscape ? 120 : 0, right: landscape ? undefined : 0, top: landscape ? 90 : 110, width: landscape ? 760 : undefined }}>
        <Words align={landscape ? 'left' : 'center'} parts={[['Payday', wf('payday')], ['again.', wf('again')]]} size={landscape ? 100 : 100} color="#fff" />
        <div style={{ marginTop: 16 }}>
          <Words align={landscape ? 'left' : 'center'} parts={[['12', wf('twelve')], ['salaries.', wf('salaries')], ['One', wf('one')], ['very', wf('very')], ['long', wf('long')], ['spreadsheet.', wf('spreadsheet')]]} size={landscape ? 46 : 46} color={C.ice} />
        </div>
        <div style={{ marginTop: 26, textAlign: landscape ? 'left' : 'center', opacity: tween(f, 10, 22) }}>
          <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: 24, color: '#FFD58A', background: 'rgba(255,213,138,0.12)', border: '1.5px solid rgba(255,213,138,0.35)', borderRadius: 99, padding: '8px 20px' }}>Sharma Electronics, Pune · 31 Dec, 10:40 PM</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 2. JantaHR: Run payroll

const RunScene: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const at = wf('with');
  const tapAt = wf('minutes') - 2;
  const iconP = tween(f, at - 6, at + 12);
  const fw = landscape ? 1460 : 1000;
  const rise = tween(f, at + 2, at + 26, 0, 1, easeOut);
  const zoom = landscape ? 1 : kf(f, [[tapAt + 4, 1], [tapAt + 30, 1.4]]);
  return (
    <AbsoluteFill>
      <Bg light="cobalt" specks={5} />
      <Rings cx={W / 2} cy={landscape ? 150 : 230} base={90} gap={80} count={6} opacity={0.18} />
      <div style={{ position: 'absolute', left: W / 2 - 60, top: landscape ? 60 : 160, opacity: iconP, scale: String(0.6 + 0.4 * iconP) }}><AppIcon size={120} progress={tween(f, at, at + 26)} /></div>
      <div style={{ position: 'absolute', left: 40, right: 40, top: landscape ? 210 : 320 }}>
        <Words parts={[['Minutes,', wf('minutes')], ['not', wf('not')], ['your', wf('your')], ['whole', wf('whole')], ['weekend.', wf('weekend')]]} size={landscape ? 72 : 76} color="#fff" />
      </div>
      <Obj x={(W - fw) / 2} y={landscape ? 360 : 560} rx={kf(f, [[at, 28], [at + 30, 10], [tapAt + 40, 4]])} s={(0.92 + 0.08 * rise) * zoom} o={rise}
        origin={landscape ? '50% 0%' : '0% 0%'} style={{ translate: `0px ${(1 - rise) * 200}px` }}>
        <WebFrame w={fw} vh={760}>
          <PayrollPage frame={f} generatedAt={tapAt + 4} button="run" />
          <Pointer from={[1100, 600]} to={[1460, 222]} at={tapAt} size={30} />
        </WebFrame>
      </Obj>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 3. deductions come off the salary bill

const PEEL: { key: 'pf' | 'esi' | 'pt' | 'tds'; label: string; word: string }[] = [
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
  const times = PEEL.map((p) => wf(p.word));
  let left = RUN.gross;
  PEEL.forEach((p, i) => { left -= RUN[p.key] * tween(f, times[i], times[i] + 14); });
  const netAt = wf('worked');
  const net = tween(f, netAt - 6, netAt + 10);
  const numX = landscape ? 150 : 0;
  const numY = landscape ? 280 : 200;
  const listX = landscape ? 1100 : 110;
  const listY = landscape ? 230 : 600;
  return (
    <AbsoluteFill>
      <Bg light="warm" specks={6} />
      {/* the run page, out of focus behind */}
      <Obj x={landscape ? 300 : -300} y={120} ry={-18} rx={6} s={kf(f, [[start, 1.15], [netAt + 30, 1.25]])} blur={7} o={0.35}>
        <WebFrame w={1500} vh={760}><PayrollPage frame={9999} generatedAt={0} button="none" /></WebFrame>
      </Obj>
      <div style={{ position: 'absolute', left: numX, top: numY, width: landscape ? 900 : W, textAlign: landscape ? 'left' : 'center', fontFamily: FONT }}>
        <div style={{ fontSize: 34, color: C.secondary, fontWeight: 600 }}>{net > 0.5 ? 'Net pay for 12 people' : 'Salary bill for 12 people'}</div>
        <div style={{ fontSize: landscape ? 150 : 128, fontWeight: 600, color: net > 0.5 ? C.success : C.ink, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums', marginTop: 4 }}>{inr(net > 0.5 ? RUN.net : f < start + 14 ? gross : left)}</div>
        <div style={{ fontSize: 30, color: C.secondary, marginTop: 8, opacity: net }}>{`from ${inr(RUN.gross)} gross, December 2026`}</div>
      </div>
      <div style={{ position: 'absolute', left: landscape ? numX : 0, right: landscape ? undefined : 0, top: landscape ? 640 : 1150, opacity: net }}>
        <Words align={landscape ? 'left' : 'center'} parts={[['Worked', netAt], ['out', netAt + 4], ['for', netAt + 8], ['you.', netAt + 12]]} size={landscape ? 64 : 62} />
      </div>
      {PEEL.map((p, i) => {
        const at = times[i];
        const fly = tween(f, at, at + 18, 0, 1, easeOut);
        const fromX = landscape ? numX + 260 : W / 2 - 220;
        const fromY = numY + 120;
        const toY = listY + i * (landscape ? 140 : 128);
        return (
          <Obj key={p.key} x={interpolate(fly, [0, 1], [fromX, listX])} y={interpolate(fly, [0, 1], [fromY, toY])} ry={interpolate(fly, [0, 1], [-50, landscape ? -12 : 0])} rz={interpolate(fly, [0, 1], [-8, 0])} s={interpolate(fly, [0, 1], [0.5, 1])} o={tween(f, at - 2, at + 6)} origin="0% 50%">
            <div style={{ width: landscape ? 660 : 860, height: 112, borderRadius: 24, background: '#fff', boxShadow: '0 30px 70px rgba(60,40,10,0.18), 0 4px 12px rgba(18,26,51,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 36px', fontFamily: FONT }}>
              <span style={{ fontSize: 38, fontWeight: 600, color: C.ink }}>{p.label}</span>
              <span style={{ fontSize: 44, fontWeight: 600, color: C.cobalt, fontVariantNumeric: 'tabular-nums' }}>−{inr(RUN[p.key])}</span>
            </div>
          </Obj>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 4 + 5. approve; the payslip travels to Rahul's phone and opens; Ananya's leave, one tap

/** Phone position shared by the payslip and leave scenes, so the hand-over between them reads as one place. */
const usePhone = () => {
  const { landscape } = useStage();
  const h = landscape ? 1010 : 960;
  return { h, w: h * 0.45, x: landscape ? 1150 : 400, y: landscape ? 36 : 380 };
};

const PayslipScene: React.FC = () => {
  const f = useCurrentFrame();
  const { landscape } = useStage();
  const P = usePhone();
  const approveAt = wf('approve');
  const slipAt = wf('payslip');
  const landAt = wf('lands');
  const pressAt = landAt + 8;
  const openAt = pressAt + 6;
  const phoneIn = tween(f, approveAt + 4, approveAt + 24);
  const open = tween(f, openAt, openAt + 12, 0, 1, easeInOut);
  const fw = landscape ? 980 : 600;
  const fx = landscape ? 70 : 20;
  const fy = landscape ? 300 : 210;
  const fly = tween(f, slipAt - 4, landAt, 0, 1, easeInOut);
  const sx0 = fx + fw * 0.55;
  const sy0 = fy + fw * 0.3;
  const sx1 = P.x + P.w * 0.2;
  const sy1 = P.y + P.h * 0.15;
  return (
    <AbsoluteFill>
      <Bg light="ice" specks={6} />
      <div style={{ position: 'absolute', left: landscape ? 80 : 40, right: landscape ? undefined : 40, top: landscape ? 80 : 60, width: landscape ? 980 : undefined }}>
        <Words align={landscape ? 'left' : 'center'} parts={[['Approve', approveAt], ['the', approveAt + 3], ['run.', approveAt + 6]]} size={landscape ? 66 : 58} />
        <Words align={landscape ? 'left' : 'center'} parts={[['Payslips', slipAt], ['reach', landAt - 3], ['every', landAt], ['phone.', landAt + 3]]} size={landscape ? 66 : 58} color={C.cobalt} />
      </div>
      {/* the owner's run page, angled away, handing over */}
      <Obj x={fx} y={fy} ry={landscape ? kf(f, [[approveAt - 20, 10], [landAt, 20]]) : 14} rx={4} s={landscape ? kf(f, [[approveAt - 20, 1], [landAt, 0.92]]) : 1} o={1 - 0.5 * open} origin="0% 50%">
        <WebFrame w={fw} vh={700}>
          <PayrollPage frame={f} generatedAt={-100} approvedAt={approveAt + 2} button={f < approveAt + 4 ? 'approve' : 'none'} highlight={0} />
          <Pointer from={[1150, 560]} to={[1420, 222]} at={approveAt} size={34} show={[approveAt - 26, approveAt + 14]} />
        </WebFrame>
      </Obj>
      {/* Rahul's phone: the notification arrives, he opens it, the payslip fills the screen */}
      <Obj x={P.x} y={P.y} ry={kf(f, [[approveAt, -16], [openAt + 20, -6]])} o={phoneIn} style={{ translate: `${(1 - phoneIn) * 160}px 0px` }}>
        <div style={{ position: 'relative', width: P.w, height: P.h }}>
          <Phone x={0} y={0} h={P.h}>
            <div style={{ position: 'absolute', inset: 0, translate: `${-open * 1080}px 0px` }}><NotificationsScreen frame={f} arriveAt={landAt - 4} pressAt={pressAt} /></div>
            <div style={{ position: 'absolute', inset: 0, translate: `${(1 - open) * 1080}px 0px` }}><PayslipScreen frame={f} at={openAt} /></div>
            <Tap x={540} y={470} at={pressAt} size={200} color={C.cobalt} />
          </Phone>
        </div>
      </Obj>
      {/* the payslip on its way */}
      <Obj x={interpolate(fly, [0, 1], [sx0, sx1])} y={interpolate(fly, [0, 1], [sy0, sy1]) - Math.sin(fly * Math.PI) * 120} rz={interpolate(fly, [0, 1], [-6, 4])} s={interpolate(fly, [0, 1], [1, 0.5])} o={tween(f, slipAt - 8, slipAt) * (1 - tween(f, landAt - 4, landAt + 2))}>
        <div style={{ width: 360, borderRadius: 22, background: '#fff', padding: '22px 26px', boxShadow: '0 30px 70px rgba(18,26,51,0.25)', fontFamily: FONT }}>
          <div style={{ fontSize: 18, color: C.secondary }}>Payslip · Dec 2026</div>
          <div style={{ fontSize: 28, fontWeight: 600, color: C.ink }}>{SLIP.name}</div>
          <div style={{ fontSize: 34, fontWeight: 600, color: C.success, marginTop: 6 }}>{inr(SLIP.net)}</div>
        </div>
      </Obj>
      {/* Rahul, in front */}
      <div style={{ position: 'absolute', left: landscape ? 1590 : 780, top: landscape ? 580 : 1050, opacity: phoneIn, translate: `0px ${(1 - phoneIn) * 60}px` }}>
        <Person look={RAHUL} size={landscape ? 320 : 270} mood={f > openAt + 6 ? 'happy' : 'calm'} seed={2} />
        <div style={{ textAlign: 'center', marginTop: 10 }}><span style={{ fontFamily: FONT, fontSize: 26, fontWeight: 600, color: C.ink, background: '#fff', borderRadius: 99, padding: '6px 18px', boxShadow: '0 6px 18px rgba(18,26,51,0.12)' }}>Rahul, sales</span></div>
      </div>
    </AbsoluteFill>
  );
};

const LeaveScene: React.FC = () => {
  const f = useCurrentFrame();
  const { landscape } = useStage();
  const P = usePhone();
  const leaveAt = wf('leave');
  const tapAt = wf('tap');
  const okAt = tapAt + 2;
  const ok = tween(f, okAt, okAt + 10);
  const ax = landscape ? 330 : -30;
  const ay = landscape ? 560 : 940;
  return (
    <AbsoluteFill>
      <Bg light="white" specks={5} />
      <div style={{ position: 'absolute', left: landscape ? 80 : 40, right: landscape ? undefined : 40, top: landscape ? 80 : 70 }}>
        <Words align={landscape ? 'left' : 'center'} parts={[['Leave', leaveAt], ['requests,', leaveAt + 6], ['one', tapAt - 4], ['tap.', tapAt]]} size={landscape ? 66 : 58} />
      </div>
      {/* Ananya asks */}
      <div style={{ position: 'absolute', left: ax, top: ay }}>
        <Person look={ANANYA} size={landscape ? 380 : 350} mood={ok > 0.5 ? 'happy' : 'calm'} seed={3} />
        <div style={{ textAlign: 'center', marginTop: 10 }}><span style={{ fontFamily: FONT, fontSize: 26, fontWeight: 600, color: C.ink, background: '#fff', borderRadius: 99, padding: '6px 18px', boxShadow: '0 6px 18px rgba(18,26,51,0.12)' }}>Ananya, accounts</span></div>
      </div>
      {/* the owner's phone: Approvals */}
      <Obj x={P.x} y={P.y} ry={kf(f, [[leaveAt - 10, 6], [okAt + 20, -6]])} s={kf(f, [[leaveAt - 12, 1], [leaveAt + 12, landscape ? 1.45 : 1.35]])} origin={landscape ? '50% 25%' : '50% 20%'}>
        <div style={{ position: 'relative', width: P.w, height: P.h }}>
          <Phone x={0} y={0} h={P.h}>
            <ApprovalsScreen frame={f} okAt={okAt} />
            <Tap x={760} y={1150} at={tapAt} size={220} color="#fff" />
          </Phone>
        </div>
      </Obj>
      <div style={{ position: 'absolute', left: landscape ? ax + 200 : 30, top: landscape ? ay - 230 : ay - 190, fontFamily: FONT, opacity: tween(f, leaveAt, leaveAt + 10), scale: String(0.8 + 0.2 * tween(f, leaveAt, leaveAt + 12)), transformOrigin: '0% 100%' }}>
        <div style={{ background: ok > 0.5 ? C.success : '#fff', color: ok > 0.5 ? '#fff' : C.ink, fontSize: landscape ? 36 : 32, fontWeight: 600, padding: '24px 32px', borderRadius: '30px 30px 30px 6px', boxShadow: '0 20px 50px rgba(18,26,51,0.14)', whiteSpace: landscape ? 'nowrap' : 'normal', maxWidth: landscape ? undefined : 330 }}>
          {ok > 0.5 ? 'Approved, thank you!' : 'Half day on Mon, 4 Jan?'}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 6. every deadline on one calendar (the dark scene)

const MiniCalendar: React.FC<{ done7: number; done15: number; w: number }> = ({ done7, done15, w }) => {
  const cell = w / 7;
  const days = Array.from({ length: 35 }, (_, i) => i - 3).map((d) => (d >= 1 && d <= 31 ? d : null));
  return (
    <div style={{ width: w, background: '#fff', borderRadius: 24, padding: '20px 0 16px', boxShadow: '0 40px 100px rgba(0,0,0,0.5)', fontFamily: FONT }}>
      <div style={{ fontWeight: 600, fontSize: 26, color: C.ink, padding: '0 22px 10px' }}>January 2027</div>
      <div style={{ display: 'flex' }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} style={{ width: cell, textAlign: 'center', fontSize: 17, fontWeight: 600, color: C.tertiary }}>{d}</div>)}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap' }}>
        {days.map((d, i) => {
          const p = d === 7 ? done7 : d === 15 ? done15 : -1;
          return (
            <div key={i} style={{ width: cell, height: cell * 0.86, display: 'grid', placeItems: 'center' }}>
              {d && <div style={{ width: cell * 0.68, height: cell * 0.68, borderRadius: 99, display: 'grid', placeItems: 'center', fontSize: 19, fontWeight: p >= 0 ? 600 : 400, color: p >= 0 ? '#fff' : C.ink, background: p < 0 ? 'transparent' : p > 0.5 ? C.success : C.warning }}>{d}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Deadlines: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const at = wf('every', 1);
  const ticks = [wf('salary', 1), wf('t', 1), wf('p', 1), wf('e', 1)];
  const doneAt = ticks.map((t) => t + 2);
  const fw = landscape ? 1300 : 1040;
  // the pointer clicks Mark filed on each row in turn (the salary row is ticked by the paid run itself)
  const rowY = (i: number) => 434 + i * 73;
  const bx = landscape ? 1470 : 862;
  const zoom = landscape ? kf(f, [[at, 1], [ticks[3] + 20, 1.12]]) : kf(f, [[at, 0.96], [ticks[3] + 20, 1]]);
  return (
    <AbsoluteFill>
      <Bg light="ink" specks={7} />
      <div style={{ position: 'absolute', left: 40, right: 40, top: landscape ? 60 : 70 }}>
        <Words parts={[['Every', at], ['deadline,', wf('deadline')], ['on', wf('sits')], ['one', wf('one', 2)], ['calendar.', wf('calendar')]]} size={landscape ? 68 : 56} color="#fff" />
      </div>
      <Obj x={landscape ? 60 : 20} y={landscape ? 200 : 230} ry={landscape ? kf(f, [[at, 16], [ticks[3] + 20, 6]]) : 0} rx={landscape ? 4 : 6} s={zoom} o={tween(f, at - 8, at + 8)}
        origin={landscape ? '0% 40%' : '50% 0%'}>
        <WebFrame w={fw} vw={landscape ? 1600 : 940} vh={landscape ? 780 : 760} url="jantahr.devshipit.com/hr/compliance">
          <CompliancePage frame={f} doneAt={doneAt} pressAt={[-100, ticks[1], ticks[2], ticks[3]]} compact={!landscape} />
          {[1, 2, 3].map((i) => (
            <Pointer key={i} from={i === 1 ? [bx - 270, 330] : [bx, rowY(i - 1) + 30]} to={[bx, rowY(i) + 28]} at={ticks[i]} size={30} show={[i === 1 ? ticks[1] - 28 : ticks[i] - 22, i === 3 ? ticks[3] + 26 : ticks[i] + 1]} />
          ))}
        </WebFrame>
      </Obj>
      <Obj x={landscape ? 1440 : W - 330} y={landscape ? 330 : 1120} ry={landscape ? -14 : -8} rz={landscape ? 0 : 3} o={tween(f, at + 6, at + 20)} style={{ translate: `0px ${tween(f, at + 6, at + 26, 40, 0)}px` }}>
        <MiniCalendar w={landscape ? 420 : 290} done7={tween(f, doneAt[1], doneAt[1] + 8)} done15={tween(f, doneAt[3], doneAt[3] + 8)} />
      </Obj>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 7. price

const Price: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, landscape } = useStage();
  const at = wf('payroll', 1);
  const free = wf('free');
  const bigger = wf('bigger');
  const fortyNine = wf('forty-nine');
  const size = landscape ? 96 : 80;
  const gap = landscape ? 18 : 10;
  const perRow = landscape ? 11 : 6;
  const slab = tween(f, bigger - 6, bigger + 14, 0, 1, easeInOut);
  const slabTop = landscape ? 640 : 840;
  return (
    <AbsoluteFill>
      <Bg light="white" specks={4} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: landscape ? 70 : 120 }}>
        <Words parts={[['Payroll', at], ['is', at + 4], ['free', free]]} size={landscape ? 120 : 112} />
        <div style={{ marginTop: 8 }}><Words parts={[['for', wf('for', 1)], ['up', wf('up')], ['to', wf('to', 1)], ['10', wf('ten')], ['employees.', wf('employees')]]} size={58} color={C.secondary} /></div>
      </div>
      <div style={{ position: 'absolute', left: (W - (perRow * size + (perRow - 1) * gap)) / 2, top: landscape ? 380 : 470, width: perRow * size + (perRow - 1) * gap, display: 'flex', flexWrap: 'wrap', gap, rowGap: 18 }}>
        {Array.from({ length: 11 }).map((_, i) => {
          const paid = i === 10;
          const t = paid ? bigger : free + i * 2;
          const p = tween(f, t, t + 10);
          return (
            <div key={i} style={{ opacity: p, scale: String(0.6 + 0.4 * p) }}>
              {paid
                ? <div style={{ width: size, height: size, borderRadius: 99, background: C.cobalt, color: '#fff', display: 'grid', placeItems: 'center', fontFamily: FONT, fontWeight: 600, fontSize: size * 0.32, boxShadow: '0 8px 24px rgba(10,20,70,0.25)' }}>11+</div>
                : <Face look={CAST[i % CAST.length]} size={size} tint={['#D8F0E6', '#E8EEFF', '#FFF1DB', '#FDE7E4'][i % 4]} />}
            </div>
          );
        })}
      </div>
      {/* the price, on a bold cobalt slab that rises in */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: slabTop + (1 - slab) * (H - slabTop + 40), height: H, background: `linear-gradient(160deg, ${C.cobalt}, ${C.deep})`, borderRadius: '60px 60px 0 0' }}>
        <div style={{ textAlign: 'center', fontFamily: FONT, paddingTop: landscape ? 40 : 60 }}>
          <div style={{ fontSize: landscape ? 40 : 46, color: C.ice }}>Bigger teams, from</div>
          <div style={{ fontSize: landscape ? 150 : 170, fontWeight: 600, color: '#fff', letterSpacing: '-0.03em', lineHeight: 1.05, opacity: tween(f, fortyNine, fortyNine + 8), scale: String(0.9 + 0.1 * tween(f, fortyNine, fortyNine + 14)) }}>₹49</div>
          <div style={{ fontSize: landscape ? 36 : 42, color: C.ice, opacity: tween(f, fortyNine + 8, fortyNine + 20) }}>per employee a month, billed yearly</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// 8. free setup and the address

const End: React.FC = () => {
  const f = useCurrentFrame();
  const { W, landscape } = useStage();
  const at = wf('moving');
  const setAt = wf('set');
  const startAt = wf('start');
  const cy = landscape ? 150 : 230;
  const people = landscape ? [SHARMA, RAHUL] : [SHARMA, RAHUL, ANANYA];
  return (
    <AbsoluteFill>
      <Bg light="cobalt" specks={6} />
      <Rings cx={W / 2} cy={cy} base={120} gap={90} count={7} opacity={0.16} />
      <div style={{ position: 'absolute', left: W / 2 - 75, top: cy - 75, opacity: tween(f, at, at + 14), scale: String(0.8 + 0.2 * tween(f, at, at + 16)) }}><AppIcon size={150} progress={tween(f, at, at + 30)} /></div>
      <div style={{ position: 'absolute', left: 40, right: 40, top: cy + 110 }}>
        <Words parts={[['Moving', at], ['from', at + 4], ['spreadsheets?', wf('spreadsheets')]]} size={landscape ? 52 : 56} color={C.ice} />
        <div style={{ marginTop: 14 }}><Words parts={[["We'll", setAt - 6], ['set', setAt], ['it', setAt + 2], ['up', setAt + 4], ['for', setAt + 6], ['you,', setAt + 9], ['free.', wf('free', 1)]]} size={landscape ? 88 : 86} color="#fff" /></div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: cy + (landscape ? 380 : 470), textAlign: 'center', opacity: tween(f, startAt, startAt + 12), translate: `0px ${tween(f, startAt, startAt + 16, 24, 0)}px` }}>
        <span style={{ fontFamily: FONT, fontWeight: 600, fontSize: landscape ? 46 : 50, color: C.deep, background: '#fff', borderRadius: 999, padding: '20px 46px', boxShadow: '0 20px 50px rgba(5,10,40,0.3)' }}>jantahr.devshipit.com</span>
      </div>
      {/* the shop's people, now smiling */}
      {people.map((look, i) => {
        const p = tween(f, at + 6 + i * 4, at + 24 + i * 4);
        const s = landscape ? 380 : 280;
        const x = landscape ? [120, W - 120 - s][i] : [40, W / 2 - s / 2, W - 40 - s][i];
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: (landscape ? 1080 - s * 1.15 + 40 : 1060) + (1 - p) * 80, opacity: p }}>
            <Person look={look} size={s} mood="happy" seed={i + 5} />
          </div>
        );
      })}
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
      <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 50, lineHeight: 1.25, color: '#fff', background: 'rgba(11,16,34,0.88)', borderRadius: 22, padding: '18px 30px', textAlign: 'center', opacity: o }}>{c.text}</div>
    </div>
  );
};

/** Music sits low under the voice and rises a little in the pauses; it fades in and out. */
const musicVolume = (f: number, fps: number) => {
  const t = f / fps;
  const speaking = LINE_AT.some((a, i) => t > a - 0.3 && t < a + LINE_LEN[i] + 0.1);
  const base = speaking ? 0.12 : 0.22;
  return base * Math.min(1, t / 1.2) * Math.min(1, (SMB_FRAMES / fps - t) / 1.8);
};

const SFX: { src: string; at: () => number; v: number }[] = [
  { src: 'audio/sfx/whoosh.mp3', at: () => wf('with') - 10, v: 0.25 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('minutes') - 2, v: 0.4 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('approve'), v: 0.4 },
  { src: 'audio/sfx/whoosh.mp3', at: () => wf('payslip') - 4, v: 0.2 },
  { src: 'audio/sfx/chime.mp3', at: () => wf('lands') - 4, v: 0.25 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('tap'), v: 0.4 },
  { src: 'audio/sfx/chime.mp3', at: () => wf('tap') + 2, v: 0.22 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('t', 1), v: 0.3 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('p', 1), v: 0.3 },
  { src: 'audio/sfx/tap.mp3', at: () => wf('e', 1), v: 0.3 },
  { src: 'audio/sfx/whoosh.mp3', at: () => wf('moving') - 8, v: 0.22 },
];

export const SmbDemo: React.FC<{ captions: boolean; audio: boolean }> = ({ captions, audio }) => {
  const { fps } = useVideoConfig();
  const S = {
    night: [0, wf('with') - 4],
    run: [wf('with') - 8, wf('p') - 20],
    peel: [wf('p') - 24, wf('approve') - 22],
    slip: [wf('approve') - 26, wf('leave') - 8],
    leave: [wf('leave') - 12, wf('every', 1) - 10],
    cal: [wf('every', 1) - 14, wf('payroll', 1) - 8],
    price: [wf('payroll', 1) - 12, wf('moving') - 6],
    end: [wf('moving') - 10, SMB_FRAMES],
  };
  return (
    <AbsoluteFill style={{ fontFamily: FONT, background: C.night }}>
      <SceneWindow from={S.night[0]} to={S.night[1]} fade={6}><Night /></SceneWindow>
      <SceneWindow from={S.run[0]} to={S.run[1]} wipe fade={14}><RunScene /></SceneWindow>
      <SceneWindow from={S.peel[0]} to={S.peel[1]}><Peel /></SceneWindow>
      <SceneWindow from={S.slip[0]} to={S.slip[1]} fade={6}><PayslipScene /></SceneWindow>
      <SceneWindow from={S.leave[0]} to={S.leave[1]} fade={8}><LeaveScene /></SceneWindow>
      <SceneWindow from={S.cal[0]} to={S.cal[1]} wipe fade={14}><Deadlines /></SceneWindow>
      <SceneWindow from={S.price[0]} to={S.price[1]}><Price /></SceneWindow>
      <SceneWindow from={S.end[0]} to={S.end[1] + 20} wipe fade={14}><End /></SceneWindow>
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
