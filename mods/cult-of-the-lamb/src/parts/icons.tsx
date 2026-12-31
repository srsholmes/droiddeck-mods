import type { ReactNode } from "react";
import type { HeartKind } from "../logic/hearts.ts";

const INK = "#1a080e";

/** Drawn like the game's own signs: a full shape with a thick dark edge. */
function Sign({ size = 24, children, className = "" }: { size?: number; children: ReactNode; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className={`shrink-0 ${className}`} strokeLinejoin="round" strokeLinecap="round">
      {children}
    </svg>
  );
}

export const FaithSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M2 16C7 8 12 6 16 6s9 2 14 10c-5 8-10 10-14 10S7 24 2 16Z" fill="#ffe9c4" stroke={INK} strokeWidth="2.500" />
    <circle cx="16" cy="16" r="6.500" fill="#d5262c" stroke={INK} strokeWidth="2" />
    <path d="M16 11.500v9" stroke={INK} strokeWidth="3" />
  </Sign>
);
export const FoodSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="m12 19-6 6m1.500-3.500c-3-1.500-5 1.500-3 3.500 0 3 4 3.500 4.500 1" fill="#ffe9c4" stroke={INK} strokeWidth="6" />
    <path d="m12 19-6 6m1.500-3.500c-3-1.500-5 1.500-3 3.500 0 3 4 3.500 4.500 1" fill="none" stroke="#ffe9c4" strokeWidth="2.500" />
    <path d="M11 11C13 4 22 1 27 6s2 14-5 16c-6 2-13-4-11-11Z" fill="#c4502f" stroke={INK} strokeWidth="2.500" />
    <path d="M15 10c2-4 6-5 9-3" fill="none" stroke="#ffb27a" strokeWidth="2.500" />
  </Sign>
);
export const HealthSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M16 3c6 8 10 12 10 17a10 10 0 0 1-20 0C6 15 10 11 16 3Z" fill="#8fc46a" stroke={INK} strokeWidth="2.500" />
    <path d="M16 14v11M10.500 19.500h11" stroke="#fff4d6" strokeWidth="4" />
  </Sign>
);
export const WarmthSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M17 2c1 6 9 9 9 18a10 10 0 0 1-20 0c0-6 5-8 5-13 3 1 4 3 4 6 2-3 3-7 2-11Z" fill="#ff8a35" stroke={INK} strokeWidth="2.500" />
    <path d="M16 16c1 4 5 4 5 8a5 5 0 0 1-10 0c0-3 4-4 5-8Z" fill="#ffe08a" />
  </Sign>
);
export const BedSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M3 8v18M3 21h26v5M3 16h26v5H3Z" fill="#b9343a" stroke={INK} strokeWidth="6" />
    <path d="M3 8v18M29 17v9" stroke="#ffe9c4" strokeWidth="3" />
    <path d="M4 16h24v5H4Z" fill="#b9343a" />
    <circle cx="9" cy="13" r="3" fill="#ffe9c4" />
  </Sign>
);
/** A hood: a follower whose portrait is not there yet. */
export const HoodSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M16 3c8 0 11 7 11 14 0 6-3 11-11 11S5 23 5 17C5 10 8 3 16 3Z" fill="#b3232c" stroke={INK} strokeWidth="2" />
    <ellipse cx="16" cy="18" rx="7" ry="8" fill="#1f0a12" />
    <circle cx="13" cy="17" r="1.800" fill="#ffe9c4" />
    <circle cx="19" cy="17" r="1.800" fill="#ffe9c4" />
  </Sign>
);
export const CardSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <rect x="7" y="2" width="18" height="28" rx="3" fill="#7d1a28" stroke={INK} strokeWidth="2.500" />
    <rect x="10" y="5" width="12" height="22" rx="1" fill="none" stroke="#f0b260" strokeWidth="1.500" />
    <path d="m16 9 2 5 4 2-4 2-2 5-2-5-4-2 4-2Z" fill="#f0b260" />
  </Sign>
);
export const FlameSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M16 2c2 7 11 9 11 18a11 10 0 0 1-22 0c0-7 4-8 5-14 3 1 4 3 4 6 2-3 3-6 2-10Z" fill="#8a3fc0" stroke={INK} strokeWidth="2.500" />
    <path d="M16 15c1 4 5 5 5 9a5 5 0 0 1-10 0c0-4 4-5 5-9Z" fill="#f2c4ff" />
  </Sign>
);
export const RelicSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M11 3h10v6l6 6-11 15L5 15l6-6Z" fill="#3f9c8c" stroke={INK} strokeWidth="2.500" />
    <path d="m11 9 5 6 5-6M5 15h22M16 15v13" fill="none" stroke="#c6fff0" strokeWidth="2" />
  </Sign>
);
export const LambSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M7 12C0 10 1 18 7 17M25 12c7-2 6 6 0 5" fill="#fff4e0" stroke={INK} strokeWidth="2" />
    <path d="M16 7c7 0 10 5 9 11-1 7-5 11-9 11s-8-4-9-11C6 12 9 7 16 7Z" fill="#fff4e0" stroke={INK} strokeWidth="2.500" />
    <path d="m10 8-1-6 4 3 3-4 3 4 4-3-1 6c-3-2-9-2-12 0Z" fill="#c4202a" stroke={INK} strokeWidth="2" />
    <circle cx="12" cy="18" r="2.200" fill={INK} />
    <circle cx="20" cy="18" r="2.200" fill={INK} />
  </Sign>
);
export const FlockSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M9 8c5 0 7 4 7 9v11H2V17c0-5 2-9 7-9ZM23 8c5 0 7 4 7 9v11H16V17c0-5 2-9 7-9Z" fill="#8f1f2a" stroke={INK} strokeWidth="2" />
    <path d="M16 4c6 0 9 5 9 11v14H7V15c0-6 3-11 9-11Z" fill="#cf2f36" stroke={INK} strokeWidth="2.500" />
    <ellipse cx="16" cy="15" rx="5" ry="6" fill="#1f0a12" />
    <circle cx="14" cy="14" r="1.500" fill="#ffe9c4" />
    <circle cx="18.500" cy="14" r="1.500" fill="#ffe9c4" />
  </Sign>
);
export const SwordSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M28 3 26 12 14 23l-5-5L20 6Z" fill="#ffe9c4" stroke={INK} strokeWidth="2.500" />
    <path d="m6 16 10 10M9 22l-6 7" stroke={INK} strokeWidth="6.500" />
    <path d="m6 16 10 10" stroke="#f0b260" strokeWidth="3" />
    <path d="m9 23-5.500 5.500" stroke="#c4202a" strokeWidth="3.500" />
  </Sign>
);
export const SetupSign = ({ size }: { size?: number }) => (
  <Sign size={size}>
    <path d="M16 2v28M2 16h28M6 6l20 20M26 6 6 26" stroke={INK} strokeWidth="7.500" />
    <path d="M16 3v26M3 16h26M7 7l18 18M25 7 7 25" stroke="#e8c39a" strokeWidth="4" />
    <circle cx="16" cy="16" r="8" fill="#e8c39a" />
    <circle cx="16" cy="16" r="4" fill={INK} />
  </Sign>
);

const HEARTS: Record<HeartKind, [string, string]> = {
  red: ["#e0262c", "#ff8f7a"],
  spirit: ["#f3e6cf", "#ffffff"],
  blue: ["#3f8fe0", "#b5e0ff"],
  black: ["#4b3a55", "#a58ab5"],
  fire: ["#ff8426", "#ffe08a"],
  ice: ["#7fdce8", "#f0ffff"],
};
const HEART = "M16 29C6 21 2 16 2 10.500A7 7 0 0 1 16 8a7 7 0 0 1 14 2.500C30 16 26 21 16 29Z";

export function HeartSign({ kind, halves, small, size }: { kind: HeartKind; halves: 0 | 1 | 2; small?: boolean | undefined; size: number }) {
  const [fill, light] = HEARTS[kind];
  const width = small ? size / 2 + 2 : size;
  return (
    <svg width={width} height={size} viewBox={small ? "0 0 18 32" : "0 0 32 32"} aria-hidden className="inked shrink-0" strokeLinejoin="round">
      <path d={HEART} fill="#2a0c16" stroke={INK} strokeWidth="3" />
      {halves > 0 && (
        <g style={halves === 1 ? { clipPath: "inset(0 50% 0 0)" } : undefined}>
          <path d={HEART} fill={fill} stroke={INK} strokeWidth="2.500" />
          <path d="M6.500 12c0-3 2-4.500 4-4.500" fill="none" stroke={light} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {small && <path d="M16.500 8v20" stroke={INK} strokeWidth="2.500" />}
      <path d={HEART} fill="none" stroke={halves ? INK : "#7c3a44"} strokeWidth={halves ? 2.5 : 1.5} />
    </svg>
  );
}
