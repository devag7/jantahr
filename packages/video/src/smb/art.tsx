/**
 * Drawn characters and the shop, in flat shapes (no photos of real people). Everything here is vector, so it stays
 * sharp at any camera distance.
 */
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { C, FONT } from '../theme';

export type Look = {
  skin: string; hair: string; shirt: string; collar?: string;
  style: 'short' | 'side' | 'long' | 'bun' | 'bald';
  glasses?: boolean; moustache?: boolean; bindi?: boolean;
};

export const SHARMA: Look = { skin: '#C98E64', hair: '#2B2420', shirt: '#2350E8', collar: '#1B3FC2', style: 'side', glasses: true, moustache: true };
export const RAHUL: Look = { skin: '#B07A52', hair: '#1D1A18', shirt: '#12805C', collar: '#0E6A4C', style: 'short' };
export const ANANYA: Look = { skin: '#D7A07A', hair: '#231A16', shirt: '#E0A21B', collar: '#C2880F', style: 'bun', bindi: true };
export const KAVYA: Look = { skin: '#9E6B47', hair: '#191514', shirt: '#C8283A', collar: '#A51F2F', style: 'long' };
export const IMRAN: Look = { skin: '#B98559', hair: '#2A211C', shirt: '#5A6380', collar: '#454D68', style: 'short', moustache: true };

export const CAST: Look[] = [SHARMA, RAHUL, ANANYA, KAVYA, IMRAN];

/**
 * A head-and-shoulders character, drawn in a 400x460 box. `mood` changes the face: tired (half-shut eyes, flat
 * mouth) or happy (smile). It breathes and blinks a little so it never looks pasted on.
 */
export const Person: React.FC<{ look: Look; size: number; mood?: 'tired' | 'happy' | 'calm'; seed?: number; style?: React.CSSProperties }> = ({ look, size, mood = 'calm', seed = 0, style }) => {
  const f = useCurrentFrame();
  const breathe = Math.sin((f + seed * 17) / 22) * 3;
  const blink = (f + seed * 37) % 110 < 4;
  const { skin, hair, shirt, collar = shirt } = look;
  const eyeY = 196;
  const lid = mood === 'tired' ? 0.55 : 0;
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 400 460" style={{ display: 'block', overflow: 'visible', ...style }}>
      <g transform={`translate(0 ${breathe * 0.4})`}>
        {/* shoulders */}
        <path d={`M40 460 C40 ${360 + breathe} 110 ${318 + breathe} 200 ${318 + breathe} C290 ${318 + breathe} 360 ${360 + breathe} 360 460 Z`} fill={shirt} />
        <path d={`M160 ${322 + breathe} L200 ${372 + breathe} L240 ${322 + breathe} Z`} fill={collar} />
        {/* neck */}
        <rect x="172" y="262" width="56" height="70" rx="22" fill={skin} />
        <path d="M172 300 Q200 318 228 300 L228 312 Q200 330 172 312 Z" fill="#000" opacity="0.12" />
        {/* hair behind */}
        {look.style === 'long' && <path d="M112 190 C104 300 120 360 150 380 L250 380 C280 360 296 300 288 190 Z" fill={hair} />}
        {look.style === 'bun' && <circle cx="200" cy="92" r="40" fill={hair} />}
        {/* head */}
        <ellipse cx="200" cy="200" rx="86" ry="98" fill={skin} />
        <ellipse cx="114" cy="210" rx="14" ry="22" fill={skin} />
        <ellipse cx="286" cy="210" rx="14" ry="22" fill={skin} />
        {/* hair on top */}
        {look.style === 'short' && <path d="M114 186 C110 120 150 96 200 96 C252 96 292 122 286 186 C270 150 240 138 200 138 C160 138 130 150 114 186 Z" fill={hair} />}
        {look.style === 'side' && <path d="M112 196 C104 120 150 92 206 94 C258 96 294 124 288 190 C276 160 252 136 214 134 C200 150 160 158 124 164 C118 172 114 184 112 196 Z" fill={hair} />}
        {(look.style === 'long' || look.style === 'bun') && <path d="M110 200 C104 118 150 96 200 96 C250 96 296 118 290 200 C282 160 262 132 228 124 C206 140 160 140 140 150 C124 160 114 178 110 200 Z" fill={hair} />}
        {/* eyes */}
        {[164, 236].map((x) => (
          <g key={x}>
            {blink ? <path d={`M${x - 12} ${eyeY} Q${x} ${eyeY + 6} ${x + 12} ${eyeY}`} stroke="#1A1412" strokeWidth="5" fill="none" strokeLinecap="round" />
              : <>
                  <ellipse cx={x} cy={eyeY} rx="11" ry="13" fill="#1A1412" />
                  <circle cx={x + 4} cy={eyeY - 4} r="3.5" fill="#fff" />
                  {lid > 0 && <rect x={x - 14} y={eyeY - 16} width="28" height={26 * lid} fill={skin} />}
                </>}
            <path d={`M${x - 18} ${eyeY - 26 + (mood === 'tired' ? 4 : 0)} Q${x} ${eyeY - (mood === 'happy' ? 36 : 32)} ${x + 18} ${eyeY - 26 + (mood === 'tired' && x < 200 ? -2 : 0)}`} stroke={hair} strokeWidth="7" fill="none" strokeLinecap="round" />
          </g>
        ))}
        {look.glasses && <g fill="none" stroke="#1A1412" strokeWidth="5"><rect x="136" y="176" width="56" height="42" rx="14" /><rect x="208" y="176" width="56" height="42" rx="14" /><path d="M192 194 L208 194" /></g>}
        {look.bindi && <circle cx="200" cy="160" r="6" fill="#C8283A" />}
        {/* nose and mouth */}
        <path d="M200 206 Q192 236 204 240" stroke="#000" strokeOpacity="0.18" strokeWidth="5" fill="none" strokeLinecap="round" />
        {look.moustache && <path d="M168 256 Q200 242 232 256 Q200 262 168 256 Z" fill={hair} />}
        {mood === 'happy' && <path d="M166 262 Q200 296 234 262 Q200 280 166 262 Z" fill="#7A2E2A" />}
        {mood === 'calm' && <path d="M174 266 Q200 282 226 266" stroke="#7A2E2A" strokeWidth="6" fill="none" strokeLinecap="round" />}
        {mood === 'tired' && <path d="M178 272 Q200 266 222 272" stroke="#7A2E2A" strokeWidth="6" fill="none" strokeLinecap="round" />}
        <ellipse cx="150" cy="240" rx="16" ry="9" fill="#E8665A" opacity={mood === 'happy' ? 0.28 : 0.12} />
        <ellipse cx="250" cy="240" rx="16" ry="9" fill="#E8665A" opacity={mood === 'happy' ? 0.28 : 0.12} />
      </g>
    </svg>
  );
};

/** A small round face for counting people (the free-for-10 scene). */
export const Face: React.FC<{ look: Look; size: number; tint?: string }> = ({ look, size, tint }) => (
  <div style={{ width: size, height: size, borderRadius: 999, background: tint ?? '#fff', overflow: 'hidden', display: 'grid', placeItems: 'end center', boxShadow: '0 8px 24px rgba(10,20,70,0.18)' }}>
    <Person look={look} size={size * 0.92} />
  </div>
);

/**
 * The shop: Sharma Electronics, Pune. A storefront with a cobalt awning, a lit sign and shelves of boxes.
 * `night` dims it and lights one warm bulb over the counter.
 */
export const Shop: React.FC<{ width: number; night?: boolean; style?: React.CSSProperties }> = ({ width, night, style }) => {
  const f = useCurrentFrame();
  const flicker = 0.92 + 0.08 * Math.sin(f / 5) * Math.sin(f / 13);
  const wall = night ? '#18203D' : '#F2E9DC';
  const shelf = night ? '#2A3358' : '#D9C6AC';
  const box = night ? ['#33407A', '#3B2F5C', '#2D4A6B', '#4A3B6E'] : ['#F4B860', '#7FB3E8', '#E8826B', '#9AD0B5'];
  return (
    <svg width={width} height={width * 0.5} viewBox="0 0 1600 800" style={{ display: 'block', ...style }}>
      <defs>
        <radialGradient id="bulb" cx="0.5" cy="0.3" r="0.6"><stop offset="0" stopColor="#FFD58A" stopOpacity={0.55 * flicker} /><stop offset="1" stopColor="#FFD58A" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x="0" y="0" width="1600" height="800" fill={wall} />
      {/* sign board */}
      <rect x="380" y="40" width="840" height="120" rx="18" fill={night ? '#0E1631' : C.ink} />
      <text x="800" y="118" textAnchor="middle" fontFamily={FONT} fontWeight="600" fontSize="62" letterSpacing="6" fill={night ? '#A9E7FF' : '#FFFFFF'} opacity={night ? 0.9 * flicker : 1}>SHARMA ELECTRONICS</text>
      <text x="800" y="150" textAnchor="middle" fontFamily={FONT} fontSize="24" letterSpacing="10" fill={night ? '#7D8BC4' : '#A9B3D6'}>PUNE · SINCE 2009</text>
      {/* awning */}
      {Array.from({ length: 16 }).map((_, i) => (
        <path key={i} d={`M${i * 100} 180 L${i * 100 + 100} 180 L${i * 100 + 100} 250 Q${i * 100 + 50} 280 ${i * 100} 250 Z`} fill={i % 2 ? (night ? '#1B2E7A' : '#FFFFFF') : (night ? '#203C9E' : C.cobalt)} />
      ))}
      {/* shelves */}
      {[330, 470, 610].map((y, r) => (
        <g key={y}>
          {[60, 1140].map((x0) => (
            <g key={x0}>
              <rect x={x0} y={y} width="400" height="14" fill={shelf} />
              {Array.from({ length: 5 }).map((_, i) => {
                const h = 60 + ((i * 37 + r * 23) % 50);
                return <rect key={i} x={x0 + 12 + i * 78} y={y - h} width="64" height={h} rx="6" fill={box[(i + r) % 4]} />;
              })}
            </g>
          ))}
        </g>
      ))}
      {/* a TV on the wall and the counter */}
      <rect x="640" y="300" width="320" height="190" rx="14" fill={night ? '#0B1022' : '#222A44'} />
      <rect x="656" y="316" width="288" height="158" rx="8" fill={night ? '#1A2B6B' : '#3A5BD9'} opacity={night ? 0.7 : 1} />
      <rect x="520" y="600" width="560" height="200" rx="16" fill={night ? '#232C52' : '#B8875A'} />
      <rect x="520" y="600" width="560" height="22" rx="10" fill={night ? '#2E3963' : '#CF9C6C'} />
      {night && <>
        <line x1="800" y1="0" x2="800" y2="200" stroke="#3A4270" strokeWidth="4" />
        <circle cx="800" cy="210" r="16" fill="#FFE2A8" opacity={flicker} />
        <rect x="0" y="0" width="1600" height="800" fill="url(#bulb)" />
      </>}
    </svg>
  );
};
