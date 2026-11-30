/*
 * The 1st of the Month, in four scenes and an ending. Drawing units: 800 × 450.
 *
 * Each scene is drawn once and moves only by CSS animations (payday.css), timed from the
 * moment the scene mounts, so remounting a scene replays it. Still things sit inside the
 * "ink" filter (wobbly hand-drawn outlines, like the funhouse rooms).
 */
import type { CSSProperties, ReactNode } from 'react';
import type { CalendarPage } from './calendar';

export const INK = '#1a0d08';
const PAPER = '#f3e6c8';
const SKIN = '#e8b48a';
const JERSEY = '#1f5b3a';
const JERSEY_DARK = '#174630';
const GOLD = '#e8b923';
const PANTS = '#3b4a6b';
const PANTS_DARK = '#2c3852';
const CAP = GOLD;
const CAP_DARK = JERSEY_DARK;
const WOOD = '#7a4b2a';
const WOOD_DARK = '#5e3820';
const MONEY = '#8fbf6f';
const MONEY_DARK = '#4f7d3a';
const RED = '#b3261e';

const line = {
  stroke: INK,
  strokeWidth: 3,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;

/** CSS custom properties, which React's style type doesn't know about. */
const vars = (v: Record<string, string | number>) => v as CSSProperties;

export interface SceneProps {
  pages: CalendarPage[];
}

/** Shared drawing defs: the wobbly ink and the bank floor tiles. Rendered once per stage. */
export function Defs() {
  return (
    <defs>
      <filter id="fotm-ink">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="11" />
        <feDisplacementMap in="SourceGraphic" scale="3.5" />
      </filter>
      <pattern id="fotm-tiles" width="40" height="40" patternUnits="userSpaceOnUse">
        <rect width="40" height="40" fill="#e9e1cf" />
        <rect width="20" height="20" fill="#4a4038" />
        <rect x="20" y="20" width="20" height="20" fill="#4a4038" />
      </pattern>
      <pattern id="fotm-paper" width="36" height="36" patternUnits="userSpaceOnUse">
        <rect width="36" height="36" fill="#d9c49a" />
        <rect x="18" width="18" height="36" fill="#d2bb8e" />
      </pattern>
      <linearGradient id="fotm-sunset" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3b2a5a" />
        <stop offset="0.55" stopColor="#c8553d" />
        <stop offset="1" stopColor="#f6b35a" />
      </linearGradient>
      <linearGradient id="fotm-night-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#070a1c" />
        <stop offset="1" stopColor="#24305a" />
      </linearGradient>
      <clipPath id="fotm-dream-clip">
        <ellipse cx={540} cy={130} rx={140} ry={78} />
      </clipPath>
      <radialGradient id="fotm-vignette" cx="50%" cy="50%" r="75%">
        <stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.45" />
      </radialGradient>
    </defs>
  );
}

const Ink = ({ children }: { children: ReactNode }) => <g filter="url(#fotm-ink)">{children}</g>;

/** Old-film darkening at the edges, over every scene. */
const Vignette = () => (
  <rect width="800" height="450" fill="url(#fotm-vignette)" pointerEvents="none" />
);

interface Outfit {
  shirt: string;
  shirtDark: string;
  pants: string;
  pantsDark: string;
  hat: 'ballcap' | 'postal';
}
/** Grandpa: a green-and-gold football jersey, gold watch, gold chain, ballcap. */
const WORKER: Outfit = {
  shirt: JERSEY,
  shirtDark: JERSEY_DARK,
  pants: PANTS,
  pantsDark: PANTS_DARK,
  hat: 'ballcap',
};
const MAIL: Outfit = {
  shirt: '#4a6fa5',
  shirtDark: '#3a5785',
  pants: '#2c3e60',
  pantsDark: '#22304b',
  hat: 'postal',
};

/**
 * A person facing right, feet at (0, 0), about 176 tall. Legs and arms are separate groups
 * so CSS can swing them; `className` on the outside picks the moves.
 */
function Person({
  outfit,
  className = '',
  style,
  flip = false,
}: {
  outfit: Outfit;
  className?: string;
  style?: CSSProperties;
  /** Drawn mirrored (facing left): keeps the jersey number readable. */
  flip?: boolean;
}) {
  const { shirt, shirtDark, pants, pantsDark, hat } = outfit;
  return (
    <g className={`fotm-person ${className}`} style={style} filter="url(#fotm-ink)">
      <g className="fotm-leg fotm-leg-b">
        <rect x={-7} y={-62} width={14} height={58} rx={6} fill={pantsDark} {...line} />
        <ellipse cx={5} cy={-4} rx={12} ry={5} fill={INK} />
      </g>
      <g className="fotm-arm fotm-arm-b">
        {hat === 'ballcap' ? (
          <JerseyArm sleeve={shirtDark} />
        ) : (
          <rect x={-6} y={-116} width={12} height={50} rx={6} fill={shirtDark} {...line} />
        )}
      </g>
      <g className="fotm-leg fotm-leg-a">
        <rect x={-7} y={-62} width={14} height={58} rx={6} fill={pants} {...line} />
        <ellipse cx={5} cy={-4} rx={12} ry={5} fill={INK} />
      </g>
      <rect x={-19} y={-122} width={38} height={64} rx={12} fill={shirt} {...line} />
      {hat === 'ballcap' ? (
        <JerseyFront flip={flip} />
      ) : (
        <>
          {/* the mail satchel, on a strap */}
          <path d="M14 -120 L-14 -80" stroke="#5b3b22" strokeWidth={5} />
          <rect x={-30} y={-88} width={26} height={30} rx={4} fill="#8a5a33" {...line} />
          <path d="M-30 -80 H-4" {...line} strokeWidth={2} />
        </>
      )}
      <rect x={-19} y={-66} width={38} height={7} fill={INK} />
      <rect x={-5} y={-129} width={10} height={9} fill={SKIN} />
      <circle cx={2} cy={-142} r={18} fill={SKIN} {...line} />
      <circle cx={-7} cy={-141} r={4} fill={SKIN} {...line} />
      <circle cx={11} cy={-145} r={2.2} fill={INK} />
      <path d="M18 -143 q6 3 0 6" fill="none" {...line} strokeWidth={2} />
      <path d="M8 -134 q5 4 10 -1" fill="none" {...line} strokeWidth={2} />
      {hat === 'ballcap' ? (
        <BallCap />
      ) : (
        <>
          {/* the postal cap: flat top, gold badge */}
          <path d="M-16 -153 V-168 H21 V-153 Z" fill={shirtDark} {...line} />
          <path d="M18 -155 q12 0 16 5 h-16 z" fill={INK} />
          <circle cx={3} cy={-161} r={3} fill="#c9973f" />
        </>
      )}
      {hat === 'ballcap' && <GoldChain />}
      <g className="fotm-arm fotm-arm-a">
        {hat === 'ballcap' ? (
          <JerseyArm sleeve={shirt} watch />
        ) : (
          <>
            <rect x={-6} y={-116} width={12} height={50} rx={6} fill={shirt} {...line} />
            <circle cx={0} cy={-62} r={6} fill={SKIN} {...line} />
          </>
        )}
      </g>
    </g>
  );
}

/** The jersey's front: gold V collar and a big gold 1 (for the 1st of the month). */
function JerseyFront({ flip = false }: { flip?: boolean }) {
  return (
    <>
      <path d="M-9 -121 L1 -110 L11 -121" fill="none" stroke={GOLD} strokeWidth={3} />
      <text
        x={flip ? -1 : 1}
        y={-74}
        transform={flip ? 'scale(-1 1)' : undefined}
        textAnchor="middle"
        className="fotm-sans fotm-bold"
        fontSize={30}
        fill={GOLD}
        stroke={INK}
        strokeWidth={1}
      >
        1
      </text>
    </>
  );
}

/** Grandma's gift: a gold chain, worn over the jersey. */
function GoldChain() {
  return (
    <path
      d="M-3 -127 q6 15 15 3"
      fill="none"
      stroke={GOLD}
      strokeWidth={2.5}
      strokeDasharray="2 1.5"
    />
  );
}

/**
 * An arm hanging from the shoulder at (0, -116): short jersey sleeve with gold stripes,
 * bare forearm, and (on the near arm) Grandma's gold watch.
 */
function JerseyArm({ sleeve, watch = false }: { sleeve: string; watch?: boolean }) {
  return (
    <>
      <rect x={-5} y={-100} width={10} height={36} rx={5} fill={SKIN} {...line} strokeWidth={2.5} />
      <rect x={-7} y={-118} width={14} height={28} rx={6} fill={sleeve} {...line} />
      <path d="M-6 -100 H6 M-6 -95 H6" stroke={GOLD} strokeWidth={2.5} />
      {watch && (
        <>
          <rect
            x={-6}
            y={-75}
            width={12}
            height={6}
            rx={1}
            fill={GOLD}
            {...line}
            strokeWidth={1.5}
          />
          <circle cx={6} cy={-72} r={3} fill="#fff8dc" stroke={GOLD} strokeWidth={1.5} />
        </>
      )}
      <circle cx={0} cy={-62} r={6} fill={SKIN} {...line} />
    </>
  );
}

/** Our hero's ballcap, bill forward, on a head centred at (2, -142). */
function BallCap() {
  return (
    <>
      <path d="M-15 -150 q0 -22 18 -22 q17 0 18 22 z" fill={CAP} {...line} />
      <path d="M17 -153 q16 -2 24 4 q-10 3 -24 2 z" fill={CAP_DARK} {...line} strokeWidth={2} />
      <path d="M3 -172 V-152" stroke={CAP_DARK} strokeWidth={2} />
      <circle cx={3} cy={-172} r={2.5} fill={CAP_DARK} />
    </>
  );
}

/** Our hero: Grandpa, in his jersey and ballcap. */
const Worker = (p: { className?: string; style?: CSSProperties; flip?: boolean }) => (
  <Person outfit={WORKER} {...p} />
);

/** An envelope centred on (0, 0). */
function Envelope() {
  return (
    <>
      <rect x={-17} y={-11} width={34} height={22} fill="#f6efe0" {...line} strokeWidth={2} />
      <path d="M-17 -11 L0 3 L17 -11" fill="none" {...line} strokeWidth={2} />
    </>
  );
}

/** A banknote centred on (0, 0). */
function Bill() {
  return (
    <g>
      <rect x={-24} y={-12} width={48} height={24} rx={2} fill={MONEY} {...line} strokeWidth={2} />
      <rect
        x={-19}
        y={-8}
        width={38}
        height={16}
        fill="none"
        stroke={MONEY_DARK}
        strokeWidth={1.5}
      />
      <circle r={6} fill={MONEY} stroke={MONEY_DARK} strokeWidth={1.5} />
      <text y={3.5} textAnchor="middle" className="fotm-sans" fontSize={10} fill={MONEY_DARK}>
        $
      </text>
    </g>
  );
}

/** Close-up: the check, popping up top left (timed by the scene's .fotm-check-pop). */
function CheckCloseUp() {
  return (
    <g className="fotm-check-pop">
      <g transform="translate(-30 -55)">
        <g filter="url(#fotm-ink)">
          <rect
            x={60}
            y={80}
            width={380}
            height={176}
            rx={4}
            fill="#e4efd9"
            {...line}
            strokeWidth={4}
          />
          <rect
            x={70}
            y={90}
            width={360}
            height={156}
            fill="none"
            stroke="#9db58a"
            strokeWidth={2}
          />
        </g>
        <text x={84} y={116} className="fotm-sans fotm-bold" fontSize={13} fill={MONEY_DARK}>
          BANK OF THE 1st
        </text>
        <text x={416} y={116} textAnchor="end" className="fotm-sans" fontSize={12} fill={INK}>
          No. 0001
        </text>
        <text x={84} y={150} className="fotm-sans" fontSize={11} fill={INK}>
          PAY TO THE ORDER OF
        </text>
        <text x={210} y={152} className="fotm-script" fontSize={22} fill="#1d3d8f">
          You
        </text>
        <path d="M200 156 H330" stroke={INK} strokeWidth={1.5} />
        <rect x={344} y={134} width={72} height={26} fill="#fff" stroke={INK} strokeWidth={1.5} />
        <text
          x={380}
          y={152}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={13}
          fill={INK}
        >
          $ ENOUGH
        </text>
        <text x={84} y={188} className="fotm-script" fontSize={17} fill="#1d3d8f">
          One month&apos;s worth (barely)
        </text>
        <path d="M84 194 H330" stroke={INK} strokeWidth={1.5} />
        <text x={84} y={230} className="fotm-sans" fontSize={11} fill={INK}>
          MEMO: rent
        </text>
        <text x={320} y={228} className="fotm-script" fontSize={20} fill="#1d3d8f">
          Uncle Sam
        </text>
        <path d="M300 234 H416" stroke={INK} strokeWidth={1.5} />
      </g>
    </g>
  );
}

/* ---------- 0. The night before: in through the window, asleep, dreaming of the stoop ---------- */

const STARS = [
  [40, 40],
  [130, 90],
  [210, 30],
  [330, 60],
  [400, 120],
  [470, 40],
  [90, 150],
  [280, 140],
];
const ZZZ = [0, 1, 2];

export function NightScene() {
  return (
    <g className="fotm-night">
      {/* outside: the brownstone at night, one window ours. We push in through it. */}
      <g className="fotm-night-zoom">
        <Ink>
          <rect width="800" height="450" fill="url(#fotm-night-sky)" />
          <circle cx={380} cy={70} r={26} fill="#f3ecd2" {...line} />
          <circle cx={392} cy={62} r={22} fill="#0e1430" />
          <Skyline dusk />
          <BrownstoneWall x={470} night />
          <rect x={588} y={136} width={90} height={14} fill="#c9b79a" {...line} />
          <rect x={598} y={150} width={70} height={170} fill="#2a1a12" {...line} />
          <polygon
            points="470,420 470,403 485,403 485,386 500,386 500,370 515,370 515,353 530,353 530,336 545,336 545,320 700,320 700,420"
            fill="#6a4232"
            {...line}
          />
          <rect y={410} width={800} height={30} fill="#5d5850" {...line} />
          <rect y={440} width={800} height={12} fill="#2a2a2a" {...line} />
          {/* his window: a nightlight glow */}
          <rect x={720} y={44} width={50} height={80} fill="#3a4a7a" {...line} />
          <path d="M745 44 V124 M720 84 H770" {...line} strokeWidth={2} />
        </Ink>
        {STARS.map(([x, y], i) => (
          <circle
            key={i}
            className="fotm-twinkle"
            cx={x}
            cy={y}
            r={2}
            fill="#fff8dc"
            style={vars({ animationDelay: `${(i * 0.37) % 1.5}s` })}
          />
        ))}
      </g>
      <rect className="fotm-night-fade" width="800" height="450" fill="#000" />

      {/* inside: the bedroom */}
      <g className="fotm-bedroom">
        <Ink>
          <rect width="800" height="450" fill="#2b3360" />
          {[80, 160, 240, 320].map((y) => (
            <path key={y} d={`M0 ${y} H800`} stroke="#323b6c" strokeWidth={2} />
          ))}
          <rect y={380} width={800} height={70} fill="#4a3324" {...line} />
          {/* the window, with the city outside */}
          <rect x={660} y={60} width={120} height={150} fill="#0e1430" {...line} />
          <path
            d="M660 160 h18 v-40 h22 v-20 h20 v60 h16 v-30 h20 v30 h24 v50 h-120 z"
            fill="#33294a"
          />
          <rect x={684} y={128} width={6} height={8} fill="#ffd27a" />
          <rect x={724} y={112} width={6} height={8} fill="#ffd27a" />
          <circle cx={750} cy={88} r={12} fill="#f3ecd2" />
          <path d="M720 60 V210 M660 135 H780" {...line} strokeWidth={2} />
          <path d="M650 56 q14 80 0 160 M790 56 q-14 80 0 160" fill="#6a2f4a" opacity={0.8} />
          {/* nightstand: the alarm clock, and Grandma's gold watch laid out for morning */}
          <rect x={30} y={300} width={80} height={80} fill={WOOD} {...line} />
          <path d="M30 330 H110" {...line} strokeWidth={2} />
          <circle cx={55} cy={282} r={16} fill={PAPER} {...line} />
          <path d="M55 282 V272 M55 282 L62 286" {...line} strokeWidth={2} />
          <circle cx={44} cy={265} r={5} fill={GOLD} {...line} strokeWidth={1.5} />
          <circle cx={66} cy={265} r={5} fill={GOLD} {...line} strokeWidth={1.5} />
          <ellipse cx={92} cy={296} rx={12} ry={4} fill="none" stroke={GOLD} strokeWidth={3} />
          <circle cx={92} cy={294} r={4} fill="#fff8dc" stroke={GOLD} strokeWidth={1.5} />
          {/* the bed */}
          <rect x={120} y={210} width={26} height={170} rx={4} fill={WOOD_DARK} {...line} />
          <rect x={600} y={280} width={22} height={100} rx={4} fill={WOOD_DARK} {...line} />
          <rect x={140} y={300} width={470} height={44} rx={6} fill="#e9e1cf" {...line} />
          <path d="M150 344 V380 M596 344 V380" {...line} strokeWidth={6} />
          <ellipse cx={200} cy={290} rx={46} ry={16} fill="#f6efe0" {...line} />
        </Ink>
        {/* his ballcap, hung on the bedpost */}
        <g transform="translate(130 360) rotate(-20)" filter="url(#fotm-ink)">
          <BallCap />
        </g>
        {/* asleep: eyes shut, mouth open, snoring */}
        <g filter="url(#fotm-ink)">
          <circle cx={214} cy={268} r={22} fill={SKIN} {...line} />
          <path d="M214 247 q4 -6 0 -10" fill="none" {...line} strokeWidth={2} />
          <path d="M218 262 q6 3 12 0" fill="none" {...line} strokeWidth={2} />
          <path d="M234 268 q8 -2 6 6" fill="none" {...line} strokeWidth={2} />
          <ellipse className="fotm-snore" cx={226} cy={282} rx={5} ry={4} fill="#5a2a1e" />
        </g>
        <g className="fotm-breathe" filter="url(#fotm-ink)">
          <path
            d="M234 300 Q300 258 420 266 Q520 272 560 262 Q590 262 596 300 V344 H234 Z"
            fill="#3b5b8c"
            {...line}
          />
          <path
            d="M240 290 Q320 262 420 278 M300 344 V280 M420 344 V272 M520 344 V272"
            fill="none"
            stroke="#2c4570"
            strokeWidth={2}
          />
          <path d="M234 300 Q300 270 330 274 V300 Z" fill={JERSEY} {...line} strokeWidth={2} />
        </g>
        {ZZZ.map((i) => (
          <text
            key={i}
            x={240}
            y={240}
            className="fotm-zzz fotm-sans fotm-bold"
            fontSize={20 + i * 4}
            fill="#e8eefc"
            stroke={INK}
            strokeWidth={1}
            style={vars({ animationDelay: `${3.4 + i * 0.8}s` })}
          >
            Z
          </text>
        ))}

        {/* the dream: the stoop at sundown, the box turned up, a 40 in hand */}
        {[
          [262, 226, 6, 3.9],
          [290, 204, 9, 4.2],
          [326, 182, 13, 4.5],
        ].map(([cx, cy, r, d]) => (
          <g key={cx} transform={`translate(${cx} ${cy})`}>
            <circle
              className="fotm-count"
              r={r}
              fill="#f6efe0"
              {...line}
              strokeWidth={2}
              style={vars({ animationDelay: `${d}s` })}
            />
          </g>
        ))}
        <g className="fotm-dream">
          {[
            [410, 100],
            [450, 62],
            [510, 46],
            [575, 46],
            [635, 64],
            [672, 104],
            [676, 156],
            [640, 196],
            [575, 212],
            [505, 212],
            [445, 196],
            [404, 156],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={34} fill="#f6efe0" {...line} />
          ))}
          <ellipse cx={540} cy={130} rx={150} ry={86} fill="#f6efe0" />
          <g clipPath="url(#fotm-dream-clip)">
            <rect x={390} y={40} width={300} height={180} fill="url(#fotm-sunset)" />
            <circle cx={460} cy={180} r={26} fill="#ffd27a" />
            <polygon
              points="400,220 400,206 430,206 430,192 460,192 460,178 490,178 490,164 700,164 700,220"
              fill="#8a5641"
              stroke={INK}
              strokeWidth={2}
            />
            <g transform="translate(600 178) scale(0.45)">
              <Boombox />
            </g>
            <g transform="translate(535 178) scale(-0.45 0.45)">
              <SittingWorker flip />
            </g>
            {[0, 1].map((i) => (
              <text
                key={i}
                x={580 + i * 40}
                y={120}
                className="fotm-tune fotm-sans fotm-bold"
                fontSize={16}
                fill="#ffe9a8"
                style={vars({ animationDelay: `${i * 0.7}s` })}
              >
                ♪
              </text>
            ))}
          </g>
          <ellipse
            cx={540}
            cy={130}
            rx={140}
            ry={78}
            fill="none"
            stroke={INK}
            strokeWidth={2}
            opacity={0.4}
          />
        </g>
      </g>
      <Vignette />
    </g>
  );
}

/* ---------- 1. The calendar ---------- */

/** Hand-lettered lines on the wall, centred on x, popping in after `delay` seconds. */
function WallWriting({
  x,
  delay,
  tilt,
  lines,
}: {
  x: number;
  delay: number;
  tilt: number;
  lines: [string, number][];
}) {
  return (
    <g className="fotm-wall-write" style={vars({ animationDelay: `${delay}s` })}>
      <g transform={`translate(${x} 225) rotate(${tilt})`}>
        {lines.map(([text, size], i) => (
          <text
            key={text}
            y={(i - (lines.length - 1) / 2) * 52 + size / 3}
            textAnchor="middle"
            className="fotm-script"
            fontSize={size}
            fill={RED}
            stroke={INK}
            strokeWidth={1}
          >
            {text}
          </text>
        ))}
      </g>
    </g>
  );
}

export function CalendarScene({ pages }: SceneProps) {
  /** When the last page is gone and the 1st shows. */
  const landed = 0.8 + (pages.length - 1) * 0.75 + 0.2;
  // Front page first in `pages`; draw back to front so the 1st is underneath.
  const drawOrder = pages.map((p, i) => ({ ...p, i })).reverse();
  return (
    <g className="fotm-calendar">
      <Ink>
        <rect width="800" height="450" fill="url(#fotm-paper)" />
        <rect y="400" width="800" height="50" fill={WOOD_DARK} {...line} />
        <path d="M330 92 L400 56 L470 92" fill="none" {...line} strokeWidth={2} />
        <circle cx={400} cy={56} r={5} fill="#888" {...line} strokeWidth={2} />
        <rect x={290} y={88} width={220} height={300} rx={4} fill={WOOD} {...line} />
      </Ink>

      {drawOrder.map(({ month, day, i }) => {
        const last = i === pages.length - 1;
        return (
          <g
            key={i}
            className={last ? undefined : 'fotm-page-tear'}
            style={last ? undefined : vars({ animationDelay: `${0.8 + i * 0.75}s` })}
          >
            <g filter="url(#fotm-ink)">
              <rect x={300} y={108} width={200} height={270} fill={PAPER} {...line} />
              <text
                x={400}
                y={152}
                textAnchor="middle"
                className="fotm-script"
                fontSize={28}
                fill={INK}
              >
                {month}
              </text>
              <text
                x={400}
                y={315}
                textAnchor="middle"
                className="fotm-sans fotm-bold"
                fontSize={150}
                fill={last ? RED : INK}
              >
                {day}
              </text>
            </g>
          </g>
        );
      })}

      <Ink>
        <rect x={286} y={84} width={228} height={26} rx={4} fill={RED} {...line} />
        {[320, 360, 400, 440, 480].map((x) => (
          <circle key={x} cx={x} cy={97} r={5} fill="#3a1d12" />
        ))}
      </Ink>

      {/* the 1st lands: writing on the wall, either side of the calendar */}
      <WallWriting
        x={145}
        delay={landed}
        tilt={-6}
        lines={[
          ["It's the", 28],
          ['1st of the', 36],
          ['Month', 46],
        ]}
      />
      <WallWriting
        x={657}
        delay={landed + 0.7}
        tilt={5}
        lines={[
          ['Time to cash', 26],
          ['your checks', 26],
          ['and come up!', 30],
        ]}
      />
      <Vignette />
    </g>
  );
}

/* ---------- 2. The office ---------- */

export function OfficeScene() {
  return (
    <g className="fotm-office">
      <Ink>
        <rect width="800" height="450" fill="#b9c6a8" />
        <rect y="380" width="800" height="70" fill="#6d4c33" {...line} />
        {[120, 260, 400, 540, 680].map((x) => (
          <path key={x} d={`M${x} 382 L${x - 30} 450`} stroke={WOOD_DARK} strokeWidth={2} />
        ))}
        {/* window */}
        <rect x={70} y={70} width={170} height={140} fill="#9cc7d9" {...line} />
        <path d="M155 70 V210 M70 140 H240" {...line} />
        <rect x={60} y={208} width={190} height={10} fill={WOOD} {...line} />
        {/* the clock says quitting time */}
        <circle cx={400} cy={95} r={36} fill={PAPER} {...line} />
        <path d="M400 95 V66 M400 95 L410 112" {...line} strokeWidth={4} />
        <circle cx={400} cy={95} r={3} fill={INK} />
        {/* filing cabinet */}
        <rect x={250} y={250} width={70} height={130} fill="#8e9a86" {...line} />
        <path d="M250 293 H320 M250 336 H320" {...line} />
        <path d="M278 270 h14 M278 313 h14 M278 356 h14" {...line} strokeWidth={4} />
      </Ink>

      {/* the boss, behind the desk */}
      <Ink>
        <rect x={560} y={216} width={80} height={100} rx={14} fill="#2f2f3a" {...line} />
        <path d="M590 216 L600 250 L610 216" fill={PAPER} {...line} strokeWidth={2} />
        <path d="M597 228 L600 262 L603 228 Z" fill={RED} />
        <circle cx={600} cy={190} r={25} fill={SKIN} {...line} />
        <circle cx={588} cy={186} r={2.4} fill={INK} />
        <path d="M576 199 q8 -6 16 0 q8 -6 16 0" fill="#6b4a33" {...line} strokeWidth={2} />
        <circle cx={622} cy={190} r={5} fill={SKIN} {...line} />
      </Ink>
      <g transform="translate(570 228)">
        <g className="fotm-boss-arm" filter="url(#fotm-ink)">
          <rect x={-6} y={0} width={13} height={50} rx={6} fill="#2f2f3a" {...line} />
          <circle cx={0} cy={54} r={6} fill={SKIN} {...line} />
        </g>
      </g>
      <Ink>
        <rect x={420} y={300} width={320} height={16} fill={WOOD} {...line} />
        <rect x={432} y={316} width={296} height={84} fill={WOOD_DARK} {...line} />
        <rect x={560} y={276} width={90} height={24} fill="#c9973f" {...line} strokeWidth={2} />
        <text
          x={605}
          y={293}
          letterSpacing={1.5}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={12}
          fill={INK}
        >
          THE BOSS
        </text>
      </Ink>

      <g className="fotm-office-walk">
        <g transform="translate(0 400)">
          <g className="fotm-office-hop">
            <Worker className="fotm-walking" style={vars({ '--steps': 4 })} />
          </g>
        </g>
      </g>

      {/* the envelope: boss's hand to ours */}
      <g transform="translate(519 246)">
        <g className="fotm-envelope" filter="url(#fotm-ink)">
          <Envelope />
        </g>
      </g>

      <CheckCloseUp />
      <Vignette />
    </g>
  );
}

/* ---------- 2b. Or: the check comes in the mail ---------- */

/** The city behind: buildings, lit windows, a water tower. `dusk` darkens it for evening. */
function Skyline({ dusk = false }: { dusk?: boolean }) {
  const far = dusk ? '#4a3d66' : '#9fb0c4';
  const near = dusk ? '#33294a' : '#7d90a8';
  const lit = dusk ? '#ffd27a' : '#dfe8ef';
  const towers: [number, number, number, string][] = [
    [0, 150, 70, far],
    [60, 90, 60, far],
    [130, 190, 80, far],
    [220, 60, 70, far],
    [300, 130, 90, far],
    [20, 230, 90, near],
    [120, 200, 70, near],
    [200, 250, 110, near],
    [320, 210, 80, near],
  ];
  return (
    <>
      {towers.map(([x, y, w, fill]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width={w} height={400 - y} fill={fill} {...line} strokeWidth={2} />
          {Array.from({ length: Math.floor((380 - y) / 34) }, (_, r) =>
            Array.from({ length: Math.floor((w - 10) / 22) }, (_, c) =>
              (r * 7 + c * 3 + x) % 4 === 0 ? null : (
                <rect
                  key={`${r}-${c}`}
                  x={x + 10 + c * 22}
                  y={y + 14 + r * 34}
                  width={10}
                  height={14}
                  fill={(r + c + x) % 3 === 0 ? lit : fill}
                  stroke={INK}
                  strokeWidth={1}
                  opacity={0.9}
                />
              ),
            ),
          )}
        </g>
      ))}
      {/* a water tower up on the roof */}
      <g>
        <path d="M232 60 V40 M262 60 V40" stroke={INK} strokeWidth={3} />
        <rect
          x={226}
          y={12}
          width={42}
          height={30}
          rx={3}
          fill={dusk ? '#5e3820' : '#8a5a33'}
          {...line}
          strokeWidth={2}
        />
        <polygon
          points="222,14 247,-4 272,14"
          fill={dusk ? '#3a2416' : '#5e3820'}
          {...line}
          strokeWidth={2}
        />
      </g>
    </>
  );
}

/** A brownstone front wall from x to 800, ground at 420: windows with stone lintels. */
function BrownstoneWall({
  x,
  lit = false,
  night = false,
  stoopLeft = false,
}: {
  x: number;
  lit?: boolean;
  /** Dark windows, lights out. */
  night?: boolean;
  /** A tall stoop covers the lower-left window. */
  stoopLeft?: boolean;
}) {
  const glass = lit ? '#f6d989' : night ? '#1d2540' : '#9cc7d9';
  return (
    <>
      <rect x={x} y={-4} width={810 - x} height={424} fill="#7b4a35" {...line} />
      {[60, 120, 180, 240, 300, 360].map((y) => (
        <path key={y} d={`M${x} ${y} H800`} stroke="#6a3e2c" strokeWidth={1.5} />
      ))}
      <rect x={x - 6} y={-4} width={816 - x} height={22} fill="#5a3324" {...line} />
      {[x + 30, 720].map((wx) => (
        <g key={wx}>
          <rect x={wx - 6} y={34} width={62} height={10} fill="#c9b79a" {...line} strokeWidth={2} />
          <rect x={wx} y={44} width={50} height={80} fill={glass} {...line} />
          <path d={`M${wx + 25} 44 V124 M${wx} 84 H${wx + 50}`} {...line} strokeWidth={2} />
          {!(stoopLeft && wx !== 720) && (
            <>
              <rect
                x={wx - 6}
                y={164}
                width={62}
                height={10}
                fill="#c9b79a"
                {...line}
                strokeWidth={2}
              />
              <rect x={wx} y={174} width={50} height={110} fill={glass} {...line} />
              <path d={`M${wx + 25} 174 V284 M${wx} 228 H${wx + 50}`} {...line} strokeWidth={2} />
            </>
          )}
        </g>
      ))}
    </>
  );
}

export function MailScene() {
  return (
    <g className="fotm-mail">
      <Ink>
        <rect width="800" height="450" fill="#a9d1e0" />
        <circle cx={420} cy={70} r={28} fill="#f6d36b" {...line} />
        <Skyline />
        {/* the brownstone */}
        <BrownstoneWall x={470} />
        <rect x={588} y={136} width={90} height={14} fill="#c9b79a" {...line} />
        <rect x={598} y={150} width={70} height={170} fill="#2a1a12" {...line} />
        {/* the stoop: a landing at the door, steps down to the sidewalk, iron railings */}
        <polygon
          points="470,420 470,403 485,403 485,386 500,386 500,370 515,370 515,353 530,353 530,336 545,336 545,320 700,320 700,420"
          fill="#8a5641"
          {...line}
        />
        <rect x={606} y={350} width={60} height={48} fill="#9cc7d9" {...line} />
        <path
          d="M616 350 V398 M626 350 V398 M636 350 V398 M646 350 V398 M656 350 V398"
          stroke={INK}
          strokeWidth={2}
        />
        <path
          d="M470 360 L545 280 H700 M470 360 V420 M545 280 V320 M700 280 V320"
          fill="none"
          stroke={INK}
          strokeWidth={4}
        />
        <circle cx={470} cy={356} r={5} fill={INK} />
        {/* sidewalk, curb and street, and a street tree */}
        <rect y={410} width={800} height={30} fill="#b5ad9f" {...line} />
        <rect y={440} width={800} height={12} fill="#4a4a4a" {...line} />
        {[90, 250, 560, 760].map((x) => (
          <path key={x} d={`M${x} 412 V438`} stroke="#8f887b" strokeWidth={2} />
        ))}
        <rect x={102} y={300} width={12} height={112} fill={WOOD_DARK} {...line} />
        <circle cx={108} cy={276} r={44} fill="#5f8f4a" {...line} />
        {/* the mailbox, on its post by the stoop */}
        <rect x={394} y={310} width={12} height={102} fill={INK} {...line} />
        <path d="M368 312 V292 q0 -14 32 -14 q32 0 32 14 V312 Z" fill="#9aa3ad" {...line} />
        <text
          x={400}
          y={305}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={9}
          fill={INK}
        >
          U.S. MAIL
        </text>
      </Ink>

      {/* the lid, hinged at the back */}
      <g transform="translate(366 274)">
        <g className="fotm-lid" filter="url(#fotm-ink)">
          <rect width={68} height={8} rx={4} fill="#7d8691" {...line} strokeWidth={2} />
        </g>
      </g>
      {/* the flag: down, up for mail, down again */}
      <g transform="translate(434 306)">
        <g className="fotm-flag" filter="url(#fotm-ink)">
          <rect x={-2} y={-34} width={5} height={34} fill="#555" />
          <rect x={-2} y={-34} width={16} height={11} fill={RED} {...line} strokeWidth={1.5} />
        </g>
      </g>

      {/* the front door, at the top of the stoop, opens */}
      <g transform="translate(600 152)">
        <g className="fotm-door fotm-house-door" filter="url(#fotm-ink)">
          <rect width={66} height={168} fill="#3a2418" {...line} />
          <rect x={10} y={14} width={46} height={60} fill="none" stroke="#5e3820" strokeWidth={3} />
          <rect x={10} y={90} width={46} height={64} fill="none" stroke="#5e3820" strokeWidth={3} />
          <circle cx={56} cy={92} r={4} fill="#c9973f" {...line} strokeWidth={1.5} />
        </g>
      </g>

      {/* the mail carrier: up to the box, letter in, flag up, on his way */}
      <g className="fotm-mailman-walk">
        <g transform="translate(0 420)">
          <Person outfit={MAIL} className="fotm-mailman" />
        </g>
      </g>

      {/* Grandpa: out the front door, down the stoop to the box (facing left) */}
      <g className="fotm-mail-walk">
        <g transform="scale(-1 1)">
          <g className="fotm-mail-hop">
            <Worker
              flip
              className="fotm-walking"
              style={vars({ '--steps': 3, '--walk-at': '5s' })}
            />
          </g>
        </g>
      </g>

      {/* the envelope: into the box, and out again */}
      <g transform="translate(379 318)">
        <g className="fotm-mail-envelope" filter="url(#fotm-ink)">
          <Envelope />
        </g>
      </g>

      <CheckCloseUp />
      <Vignette />
    </g>
  );
}

/* ---------- 3. Down the street to the bank ---------- */

export function StreetScene() {
  return (
    <g className="fotm-street">
      <Ink>
        <rect width="800" height="450" fill="#9cc7d9" />
        <circle cx={110} cy={70} r={34} fill="#f6d36b" {...line} />
        {/* the town behind */}
        <path
          d="M0 380 V250 H70 V210 H150 V280 H200 V230 H280 V190 H350 V260 H420 V380 Z"
          fill="#8a9bb0"
          {...line}
        />
        {[
          [90, 230],
          [118, 230],
          [90, 260],
          [118, 260],
          [300, 210],
          [325, 210],
          [300, 240],
          [325, 240],
        ].map(([x, y]) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width={14}
            height={18}
            fill="#f3e0a0"
            {...line}
            strokeWidth={2}
          />
        ))}
        {/* the bank */}
        <polygon points="450,182 790,182 620,104" fill="#e6dccb" {...line} />
        <rect x={460} y={182} width={320} height={34} fill="#e6dccb" {...line} />
        <text
          x={620}
          y={206}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={18}
          fill={INK}
        >
          BANK OF THE 1st
        </text>
        <rect x={466} y={216} width={308} height={150} fill="#d6cbb6" {...line} />
        {[478, 532, 686, 740].map((x) => (
          <g key={x}>
            <rect x={x} y={216} width={24} height={150} fill="#f1ebde" {...line} />
            <path d={`M${x + 8} 222 V360 M${x + 16} 222 V360`} stroke="#c9bfa9" strokeWidth={2} />
          </g>
        ))}
        <text x={620} y={236} textAnchor="middle" className="fotm-sans" fontSize={11} fill={INK}>
          OPEN 9 TO 3
        </text>
        <rect x={585} y={244} width={70} height={122} fill="#2a1a12" {...line} />
        <rect x={456} y={366} width={328} height={8} fill="#cfc4ae" {...line} />
        <rect x={446} y={374} width={348} height={8} fill="#c4b8a0" {...line} />
        {/* sidewalk */}
        <rect y="380" width="800" height="70" fill="#b5ad9f" {...line} />
        <path d="M0 430 H800" {...line} />
        {[90, 260, 430, 600, 770].map((x) => (
          <path key={x} d={`M${x} 382 V430`} stroke="#8f887b" strokeWidth={2} />
        ))}
        {/* lamp post */}
        <path d="M400 380 V230" {...line} strokeWidth={6} />
        <rect x={388} y={206} width={24} height={26} fill="#f3e0a0" {...line} />
      </Ink>

      <g className="fotm-clouds">
        <Ink>
          <path
            d="M200 80 q10 -26 36 -14 q16 -20 38 0 q26 -4 24 18 z"
            fill="#fff"
            {...line}
            strokeWidth={2}
          />
          <path
            d="M520 56 q10 -22 32 -12 q14 -18 34 0 q22 -2 20 16 z"
            fill="#fff"
            {...line}
            strokeWidth={2}
          />
        </Ink>
      </g>

      {/* the bank door swings open */}
      <g transform="translate(587 246)">
        <g className="fotm-door" filter="url(#fotm-ink)">
          <rect width={66} height={118} fill={WOOD} {...line} />
          <rect
            x={10}
            y={12}
            width={46}
            height={40}
            fill="none"
            stroke={WOOD_DARK}
            strokeWidth={3}
          />
          <rect
            x={10}
            y={64}
            width={46}
            height={42}
            fill="none"
            stroke={WOOD_DARK}
            strokeWidth={3}
          />
          <circle cx={56} cy={62} r={4} fill="#c9973f" {...line} strokeWidth={1.5} />
        </g>
      </g>

      <g className="fotm-street-walk">
        <g transform="translate(0 404) scale(0.8)">
          <Worker className="fotm-walking" style={vars({ '--steps': 9 })} />
          {[0, 1, 2].map((i) => (
            <text
              key={i}
              x={20}
              y={-150}
              className="fotm-note fotm-sans fotm-bold"
              fontSize={26}
              fill={INK}
              style={vars({ animationDelay: `${0.3 + i * 0.9}s` })}
            >
              {i % 2 ? '♫' : '♪'}
            </text>
          ))}
        </g>
      </g>
      <Vignette />
    </g>
  );
}

/* ---------- 4. At the teller's window ---------- */

const FLYING = [
  { dx: -160, dy: -150, rot: -200 },
  { dx: -90, dy: -200, rot: 160 },
  { dx: -30, dy: -230, rot: -120 },
  { dx: 40, dy: -220, rot: 240 },
  { dx: 110, dy: -190, rot: -260 },
  { dx: 170, dy: -140, rot: 180 },
  { dx: -210, dy: -90, rot: 300 },
  { dx: 220, dy: -70, rot: -300 },
  { dx: -60, dy: -170, rot: 90 },
  { dx: 80, dy: -160, rot: -90 },
];

export function BankScene() {
  return (
    <g className="fotm-bank">
      <Ink>
        <rect width="800" height="450" fill="#e3d3b0" />
        <path d="M0 60 H800 M0 64 H800" stroke="#c3ae85" strokeWidth={3} />
        {[60, 200, 340].map((x) => (
          <rect
            key={x}
            x={x}
            y={90}
            width={70}
            height={190}
            rx={35}
            fill="#d4c29c"
            {...line}
            strokeWidth={2}
          />
        ))}
        <rect y="380" width="800" height="70" fill="url(#fotm-tiles)" {...line} />
        {/* the teller, behind the bars */}
        <rect x={500} y={108} width={270} height={212} fill="#5e3820" {...line} />
        <rect x={600} y={206} width={80} height={110} rx={14} fill="#f1ebde" {...line} />
        <circle cx={640} cy={182} r={23} fill={SKIN} {...line} />
        <circle cx={628} cy={180} r={2.4} fill={INK} />
        <path d="M624 192 q6 4 12 0" fill="none" {...line} strokeWidth={2} />
        <path d="M612 170 Q640 150 668 170 L640 166 Z" fill="#3f8f5a" {...line} strokeWidth={2} />
        <path d="M606 170 H618" stroke="#3f8f5a" strokeWidth={8} strokeLinecap="round" />
        {/* bars and sign */}
        <rect x={500} y={84} width={270} height={26} fill={WOOD} {...line} />
        <text
          x={635}
          y={103}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={15}
          fill="#f3e0a0"
        >
          TELLER
        </text>
        {[525, 555, 585, 615, 645, 675, 705, 735].map((x) => (
          <path key={x} d={`M${x} 110 V268`} stroke="#c9973f" strokeWidth={5} />
        ))}
        <path d="M500 268 H770" stroke="#c9973f" strokeWidth={6} />
      </Ink>

      {/* the rubber stamp */}
      <g transform="translate(586 238)">
        <g className="fotm-thump" filter="url(#fotm-ink)">
          <path d="M22 -4 L8 -44" stroke="#f1ebde" strokeWidth={12} strokeLinecap="round" />
          <path d="M22 -4 L8 -44" fill="none" stroke={INK} strokeWidth={2} opacity={0.6} />
          <rect x={-4} y={-40} width={8} height={30} fill={WOOD} {...line} strokeWidth={2} />
          <circle cy={-44} r={8} fill={WOOD} {...line} strokeWidth={2} />
          <circle cx={7} cy={-44} r={6} fill={SKIN} {...line} strokeWidth={2} />
          <rect x={-16} y={-12} width={32} height={14} fill={RED} {...line} strokeWidth={2} />
        </g>
      </g>

      <Ink>
        <rect x={470} y={312} width={330} height={12} fill={WOOD} {...line} />
        <rect x={478} y={324} width={322} height={126} fill={WOOD_DARK} {...line} />
        <path d="M520 340 h240 v90 h-240 z" fill="none" stroke={WOOD} strokeWidth={3} />
      </Ink>

      {/* the check slides across, gets stamped */}
      <g transform="translate(458 306)">
        <g className="fotm-bank-check">
          <rect x={-26} y={-8} width={52} height={14} fill="#e4efd9" {...line} strokeWidth={2} />
          <text
            className="fotm-cashed fotm-sans fotm-bold"
            y={4}
            textAnchor="middle"
            fontSize={10}
            fill={RED}
          >
            CASHED
          </text>
        </g>
      </g>

      {/* counted out, one at a time */}
      <g className="fotm-stack">
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(${560 + i * 4} ${304 - i * 4})`}>
            <g className="fotm-count" style={vars({ animationDelay: `${4.3 + i * 0.22}s` })}>
              <Bill />
            </g>
          </g>
        ))}
      </g>

      <g className="fotm-bank-walk">
        <g transform="translate(0 420)">
          <g className="fotm-bank-hop">
            <Worker className="fotm-walking" style={vars({ '--steps': 4 })} />
          </g>
        </g>
      </g>

      {/* and up they go */}
      <g transform="translate(440 268)">
        {FLYING.map(({ dx, dy, rot }, i) => (
          <g
            key={i}
            className="fotm-fly"
            style={vars({
              '--dx': `${dx}px`,
              '--dy': `${dy}px`,
              '--rot': `${rot}deg`,
              animationDelay: `${6.3 + i * 0.06}s`,
            })}
          >
            <Bill />
          </g>
        ))}
      </g>
      <Vignette />
    </g>
  );
}

/* ---------- 5. The filling station: lotto tickets, a 40 and a cigar ---------- */

function LottoTicket() {
  return (
    <>
      <rect
        x={-20}
        y={-12}
        width={40}
        height={24}
        rx={2}
        fill="#f7c6d9"
        {...line}
        strokeWidth={2}
      />
      <text y={4} textAnchor="middle" className="fotm-sans fotm-bold" fontSize={9} fill={RED}>
        LOTTO
      </text>
    </>
  );
}

/** A few lotto tickets, fanned out, centred on (0, 0). */
function LottoTickets() {
  return (
    <>
      <g transform="translate(-6 -3) rotate(-12)">
        <LottoTicket />
      </g>
      <g transform="translate(5 -1) rotate(8)">
        <LottoTicket />
      </g>
      <g transform="translate(0 3)">
        <LottoTicket />
      </g>
    </>
  );
}

/** A 40: a big forty-ounce bottle of beer, standing on (0, 0). */
function Beer() {
  return (
    <>
      <rect x={-8} y={-48} width={16} height={48} rx={4} fill="#6b3e1e" {...line} strokeWidth={2} />
      <rect x={-8} y={-34} width={16} height={14} fill="#f3e0a0" />
      <text y={-23.5} textAnchor="middle" className="fotm-sans fotm-bold" fontSize={9} fill={RED}>
        40
      </text>
      <path d="M-8 -46 Q-8 -54 -3 -58 H3 Q8 -54 8 -46 Z" fill="#6b3e1e" {...line} strokeWidth={2} />
      <rect x={-3} y={-68} width={6} height={11} fill="#6b3e1e" {...line} strokeWidth={2} />
      <rect x={-3.5} y={-71} width={7} height={4} fill="#c9973f" />
      <path
        d="M-4 -44 V-36 M-4 -18 V-5"
        stroke="#f3e6c8"
        strokeWidth={2}
        strokeLinecap="round"
        opacity={0.6}
      />
    </>
  );
}

/** A cigar centred on (0, 0), lit end to the right. */
function Cigar() {
  return (
    <>
      <rect x={-20} y={-4} width={40} height={8} rx={4} fill="#7a4b2a" {...line} strokeWidth={2} />
      <rect x={-12} y={-4} width={6} height={8} fill="#c9973f" />
    </>
  );
}

export function GasScene() {
  return (
    <g className="fotm-gas">
      <Ink>
        <rect width="800" height="450" fill="#e9e4d8" />
        <rect y={380} width={800} height={70} fill="#b9b2a2" {...line} />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path
            key={i}
            d={`M${i * 110} 380 L${i * 110 - 40} 450`}
            stroke="#9e9787"
            strokeWidth={2}
          />
        ))}
        <rect x={40} y={18} width={720} height={38} fill={RED} {...line} />
        <text
          x={400}
          y={45}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={22}
          fill="#f3e0a0"
          letterSpacing={3}
        >
          GAS · BEER · LOTTO
        </text>
        {/* the beer cooler */}
        <rect x={50} y={80} width={160} height={300} fill="#c9d3d8" {...line} />
        <rect x={62} y={104} width={136} height={264} fill="#a6c9d6" {...line} />
        <text
          x={130}
          y={98}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={12}
          fill={INK}
        >
          COLD BEER
        </text>
        {[150, 230, 310, 365].map((y) => (
          <g key={y}>
            <path d={`M62 ${y} H198`} {...line} strokeWidth={2} />
            {[78, 98, 118, 138, 158, 178].map((x) => (
              <rect
                key={x}
                x={x - 5}
                y={y - 30}
                width={10}
                height={30}
                rx={2}
                fill="#6b3e1e"
                stroke={INK}
                strokeWidth={1}
              />
            ))}
          </g>
        ))}
        <path d="M130 104 V368" {...line} strokeWidth={2} />
        {/* out the window: the pumps */}
        <rect x={240} y={90} width={160} height={160} fill="#9cc7d9" {...line} />
        <rect y={210} x={240} width={160} height={40} fill="#b5ad9f" />
        <rect x={290} y={140} width={40} height={80} rx={4} fill={RED} {...line} />
        <rect x={298} y={150} width={24} height={16} fill="#f3e0a0" {...line} strokeWidth={1.5} />
        <path d="M330 180 q22 0 18 30" fill="none" {...line} />
        <path d="M320 90 V250 M240 170 H400" {...line} />
        {/* the lotto sign, and the cigar case behind the clerk */}
        <polygon
          points="520,95 534,125 566,118 548,145 572,168 539,170 532,202 516,174 486,186 498,155 474,134 506,128"
          fill="#f6d36b"
          {...line}
        />
        <text
          x={522}
          y={156}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={14}
          fill={RED}
        >
          LOTTO
        </text>
        <rect x={716} y={110} width={74} height={180} fill={WOOD} {...line} />
        <text
          x={753}
          y={128}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={11}
          fill="#f3e0a0"
        >
          CIGARS
        </text>
        {[150, 190, 230, 270].map((y) => (
          <g key={y}>
            <rect
              x={724}
              y={y - 14}
              width={58}
              height={20}
              fill="#a0612e"
              {...line}
              strokeWidth={2}
            />
            <rect x={744} y={y - 14} width={18} height={20} fill="#c9973f" />
          </g>
        ))}
        {/* the clerk */}
        <rect x={610} y={210} width={80} height={102} rx={14} fill="#e0a030" {...line} />
        <rect x={660} y={232} width={20} height={10} fill="#fff" stroke={INK} strokeWidth={1} />
        <circle cx={650} cy={184} r={23} fill={SKIN} {...line} />
        <circle cx={636} cy={182} r={6} fill="none" {...line} strokeWidth={2} />
        <circle cx={652} cy={182} r={6} fill="none" {...line} strokeWidth={2} />
        <path d="M642 182 H646" {...line} strokeWidth={2} />
        <path d="M636 196 q6 4 12 0" fill="none" {...line} strokeWidth={2} />
        <path d="M628 172 q22 -26 46 0 z" fill={RED} {...line} strokeWidth={2} />
        {/* the counter */}
        <rect x={430} y={312} width={370} height={12} fill="#c9973f" {...line} />
        <rect x={438} y={324} width={362} height={126} fill="#4c7a80" {...line} />
      </Ink>

      {/* we pay... */}
      <g transform="translate(452 304)">
        <g className="fotm-gas-cash">
          <Bill />
        </g>
      </g>
      {/* ...and it all comes across the counter */}
      <g className="fotm-stack">
        <g transform="translate(520 300)">
          <g className="fotm-count" style={vars({ animationDelay: '3.6s' })}>
            <LottoTickets />
          </g>
        </g>
        <g transform="translate(566 312)">
          <g className="fotm-count" style={vars({ animationDelay: '4.1s' })}>
            <Beer />
          </g>
        </g>
        <g transform="translate(616 306)">
          <g className="fotm-count" style={vars({ animationDelay: '4.6s' })}>
            <Cigar />
          </g>
        </g>
      </g>

      <g className="fotm-bank-walk">
        <g transform="translate(0 420)">
          <g className="fotm-gas-hop">
            <Worker className="fotm-walking" style={vars({ '--steps': 4 })} />
          </g>
        </g>
      </g>
      <Vignette />
    </g>
  );
}

/* ---------- 6. Home to the stoop, at sundown, with the box turned up ---------- */

const PUFFS = [0, 1, 2, 3];
const TUNES = [0, 1, 2, 3, 4];

/**
 * Grandpa sitting down, facing right, hips at (0, 0): jersey, chain, beer in hand, cigar in
 * his mouth. The beer arm turns about the shoulder (CSS .fotm-drink) in its own group.
 */
function SittingWorker({ flip = false }: { flip?: boolean }) {
  return (
    <g filter="url(#fotm-ink)">
      <g transform="translate(-4 -62) rotate(25) translate(0 116)">
        <JerseyArm sleeve={JERSEY_DARK} />
      </g>
      <rect x={-6} y={-12} width={62} height={16} rx={7} fill={PANTS_DARK} {...line} />
      <rect x={-8} y={-10} width={66} height={16} rx={7} fill={PANTS} {...line} />
      <rect x={46} y={-4} width={14} height={80} rx={6} fill={PANTS} {...line} />
      <ellipse cx={60} cy={76} rx={13} ry={5} fill={INK} />
      <rect x={-18} y={-74} width={34} height={76} rx={12} fill={JERSEY} {...line} />
      <g transform="translate(-1 52)">
        <JerseyFront flip={flip} />
      </g>
      <g transform="translate(3 54)">
        <rect x={-5} y={-129} width={10} height={9} fill={SKIN} />
        <circle cx={2} cy={-142} r={18} fill={SKIN} {...line} />
        <circle cx={-7} cy={-141} r={4} fill={SKIN} {...line} />
        <path d="M8 -147 q3 -2 6 0" fill="none" {...line} strokeWidth={2} />
        <path d="M18 -143 q6 3 0 6" fill="none" {...line} strokeWidth={2} />
        <BallCap />
        <GoldChain />
        {/* the cigar, lit */}
        <rect
          x={14}
          y={-136}
          width={22}
          height={6}
          rx={3}
          fill="#7a4b2a"
          {...line}
          strokeWidth={1.5}
        />
        <circle className="fotm-ember" cx={37} cy={-133} r={3.5} />
      </g>
      <g transform="translate(8 -62)">
        <g className="fotm-drink">
          <g transform="translate(0 116)">
            <JerseyArm sleeve={JERSEY} watch />
          </g>
          <g transform="translate(0 52) rotate(20) translate(0 26)">
            <Beer />
          </g>
          <circle cx={0} cy={52} r={6} fill={SKIN} {...line} />
        </g>
      </g>
    </g>
  );
}

/** A big silver boombox standing on (0, 0), speakers thumping. */
function Boombox() {
  return (
    <g filter="url(#fotm-ink)">
      <path d="M-50 -96 V-112 H50 V-96" fill="none" {...line} strokeWidth={6} />
      <rect x={-78} y={-98} width={156} height={98} rx={10} fill="#b8bcc4" {...line} />
      <rect x={-70} y={-90} width={140} height={10} rx={2} fill="#4a4a4a" />
      {[-46, 46].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={-40} r={30} fill="#2a2a2a" {...line} />
          <g className="fotm-speaker">
            <circle cx={cx} cy={-40} r={20} fill="#4a4a4a" stroke="#777" strokeWidth={2} />
            <circle cx={cx} cy={-40} r={7} fill="#888" />
          </g>
        </g>
      ))}
      <rect x={-14} y={-66} width={28} height={36} rx={2} fill="#333" {...line} strokeWidth={2} />
      <circle cx={-5} cy={-50} r={4} fill="#b8bcc4" />
      <circle cx={5} cy={-50} r={4} fill="#b8bcc4" />
      {[-60, -48, -36, 36, 48, 60].map((x, i) => (
        <rect key={x} x={x - 3} y={-80} width={6} height={4} fill={i % 2 ? RED : GOLD} />
      ))}
    </g>
  );
}

export function StoopScene() {
  return (
    <g className="fotm-stoop">
      <Ink>
        <rect width="800" height="450" fill="url(#fotm-sunset)" />
        <circle className="fotm-sun-sets" cx={300} cy={300} r={44} fill="#ffd27a" {...line} />
        <Skyline dusk />
        <BrownstoneWall x={470} lit />
        {/* the door at the top of the stoop, its lamp lit */}
        <rect x={588} y={80} width={90} height={14} fill="#c9b79a" {...line} />
        <rect x={598} y={94} width={70} height={170} fill="#3a2418" {...line} />
        <rect x={606} y={104} width={54} height={60} fill="#f6d989" opacity={0.5} />
        <circle cx={690} cy={124} r={26} fill="#ffe9a8" opacity={0.35} />
        <rect
          x={683}
          y={112}
          width={14}
          height={22}
          rx={4}
          fill="#ffe9a8"
          {...line}
          strokeWidth={2}
        />
        {/* the stoop, bigger steps up close */}
        <polygon
          points="200,420 200,394 250,394 250,368 300,368 300,342 350,342 350,316 400,316 400,290 450,290 450,264 696,264 696,420"
          fill="#8a5641"
          {...line}
        />
        <path
          d="M200 360 L450 200 H580 M200 360 V420 M450 200 V264 M580 200 V264"
          fill="none"
          stroke={INK}
          strokeWidth={4}
        />
        {/* the garden-level window under the landing, lit */}
        <rect x={540} y={296} width={70} height={56} fill="#f6d989" {...line} />
        <path
          d="M552 296 V352 M564 296 V352 M576 296 V352 M588 296 V352 M600 296 V352"
          stroke={INK}
          strokeWidth={2}
        />
        <circle cx={200} cy={356} r={6} fill={INK} />
        <rect y={410} width={800} height={30} fill="#9a9284" {...line} />
        <rect y={440} width={800} height={12} fill="#3a3a3a" {...line} />
      </Ink>

      {/* the lotto tickets, set on the step */}
      <g transform="translate(424 280) rotate(-6)" filter="url(#fotm-ink)">
        <LottoTickets />
      </g>

      {/* the box, turned up, beside him on the step */}
      <g transform="translate(330 342)">
        <Boombox />
        {TUNES.map((i) => (
          <text
            key={i}
            x={i % 2 ? 40 : -50}
            y={-110}
            className="fotm-tune fotm-sans fotm-bold"
            fontSize={24}
            fill="#ffe9a8"
            stroke={INK}
            strokeWidth={1}
            style={vars({ animationDelay: `${i * 0.6}s` })}
          >
            {i % 2 ? '♫' : '♪'}
          </text>
        ))}
      </g>

      {/* Grandpa on the stoop, facing down the street, nodding along */}
      <g transform="translate(262 342) scale(-1 1)">
        <g className="fotm-bob">
          <SittingWorker flip />
        </g>
      </g>

      {/* smoke rings off the cigar */}
      {PUFFS.map((i) => (
        <circle
          key={i}
          className="fotm-puff"
          cx={222}
          cy={262}
          r={5}
          style={vars({ animationDelay: `${0.4 + i * 0.9}s` })}
        />
      ))}
      <Vignette />
    </g>
  );
}

/* ---------- The end ---------- */

/** What rains down at the end: mostly money, plus the goods it buys. */
const RAIN_ITEMS = [
  () => <Bill />,
  () => (
    <g transform="translate(0 34)" className="fotm-glow">
      <Beer />
    </g>
  ),
  () => <Bill />,
  () => (
    <g className="fotm-glow">
      <Cigar />
    </g>
  ),
  () => <LottoTickets />,
];
const RAIN = Array.from({ length: 20 }, (_, i) => ({
  x: 25 + ((i * 157) % 750),
  delay: (i * 0.61) % 6,
  dur: 5 + ((i * 3) % 4),
  rot: (i % 2 ? 1 : -1) * (180 + ((i * 47) % 200)),
  Item: RAIN_ITEMS[i % RAIN_ITEMS.length],
}));

export function EndScene() {
  return (
    <g className="fotm-end">
      <rect width="800" height="450" fill="#2a1a12" />
      {RAIN.map(({ x, delay, dur, rot, Item }, i) => (
        <g key={i} transform={`translate(${x} -60)`}>
          <g
            className="fotm-rain"
            style={vars({
              animationDelay: `${delay}s`,
              animationDuration: `${dur}s`,
              '--rot': `${rot}deg`,
            })}
          >
            <Item />
          </g>
        </g>
      ))}
      <g className="fotm-end-card">
        <g filter="url(#fotm-ink)">
          <rect
            x={170}
            y={80}
            width={460}
            height={290}
            rx={6}
            fill={PAPER}
            {...line}
            strokeWidth={4}
          />
          <rect x={166} y={76} width={468} height={30} rx={6} fill={RED} {...line} />
        </g>
        <text x={400} y={150} textAnchor="middle" className="fotm-script" fontSize={30} fill={INK}>
          It&apos;s the
        </text>
        <text
          x={400}
          y={222}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={54}
          fill={RED}
        >
          1st of the
        </text>
        <text
          x={400}
          y={280}
          textAnchor="middle"
          className="fotm-sans fotm-bold"
          fontSize={54}
          fill={RED}
        >
          Month
        </text>
        <text x={400} y={338} textAnchor="middle" className="fotm-script" fontSize={22} fill={INK}>
          Cash your checks and come up!
        </text>
      </g>
    </g>
  );
}
