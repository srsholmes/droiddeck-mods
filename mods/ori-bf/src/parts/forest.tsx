import { memo, type ReactNode } from "react";
import { branch, dice, grass } from "../logic/scribble.ts";

/** Our own drawing of a wood at night, after the look of the game's menus. The light has the colour of the area. */
export const Forest = memo(function Forest() {
  const roll = dice(11);
  const trunks = Array.from({ length: 9 }, (_, i) => ({ x: i * 66 + roll(-20, 20), wide: roll(16, 40), far: roll() }));
  const boughs: [number, number, number, number, number, number][] = [
    [21, 14, 66, -0.25, 120, 9],
    [8, 10, 190, 0.35, 80, 6],
    [35, 520, 40, 2.95, 150, 10],
    [4, 524, 225, 3.6, 70, 6],
  ];
  return (
    <svg viewBox="0 0 538 405" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 h-full w-full">
      <defs>
        <linearGradient id="trunk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c2c4e" stopOpacity="0.15" />
          <stop offset="0.6" stopColor="#101c38" stopOpacity="0.75" />
          <stop offset="1" stopColor="#060b18" />
        </linearGradient>
        <linearGradient id="shaft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--light)" stopOpacity="0.34" />
          <stop offset="1" stopColor="var(--light)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14234a" />
          <stop offset="0.65" stopColor="#294673" />
          <stop offset="1" stopColor="#142443" />
        </linearGradient>
        <filter id="soft" x="-20%" y="-10%" width="140%" height="120%">
          <feGaussianBlur stdDeviation="13" />
        </filter>
        <filter id="far">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <radialGradient id="glade" cx="0.5" cy="0.42" r="0.6">
          <stop offset="0" stopColor="var(--light)" stopOpacity="0.28" />
          <stop offset="1" stopColor="var(--light)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="538" height="405" fill="url(#mist)" />
      <rect width="538" height="405" fill="url(#glade)" />
      <g filter="url(#far)">
        {trunks.map(({ x, wide, far }, i) => (
          <path
            key={i}
            opacity={0.35 + far * 0.4}
            fill="url(#trunk)"
            d={`M${x} -5h${wide}q-4 200 ${8 + far * 8} 415h${-wide - 26}q14 -215 ${18 - far * 8} -415z`}
          />
        ))}
      </g>
      <path filter="url(#soft)" fill="url(#shaft)" d="M150 -10h60l-70 420h-120zM300 -10h34l-10 420h-90zM410 -10h50l30 420h-90z" />
      <path fill="#050a16" d="M-5 -5h26q-8 200 12 415h-40zM543 -5h-22q9 220 -14 415h40z" />
      {boughs.flatMap(([seed, x, y, angle, length, thick], b) =>
        branch(seed, x, y, angle, length, thick).map(([d, t], i) => (
          <path key={`${b} ${i}`} d={d} fill="none" stroke="#050a16" strokeWidth={t} strokeLinecap="round" />
        )),
      )}
    </svg>
  );
});

const front = grass(5, 538, 20, 19);
const back = grass(17, 538, 18, 14);

/** Dark ground with grass along its upper edge: what stands on it is always easy to read. */
export function Ground({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`ground ${className}`}>
      <svg viewBox="0 0 538 24" preserveAspectRatio="none" aria-hidden="true" className="grass">
        <path d={back} fill="var(--light)" opacity="0.35" />
        <path d={front} fill="#040811" stroke="var(--light)" strokeOpacity="0.3" strokeWidth="0.7" />
      </svg>
      {children}
    </div>
  );
}
