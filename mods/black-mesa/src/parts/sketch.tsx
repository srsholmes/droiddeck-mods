import type { Ammo } from "../protocol.ts";

/** Our own small drawings, for a kind the game has none for and for when its files cannot be read. 24 by 24. */
const LINES: Record<Ammo, string> = {
  "9mm": "M9 21V9l2-5h2l2 5v12zM9 17h6M9 9h6",
  "357": "M5 21v-9l2-4 2 4v9zM15 21v-9l2-4 2 4v9zM5 18h4M15 18h4",
  buckshot: "M4 21V6h6v15zM14 21V6h6v15zM4 17h6M14 17h6",
  bolt: "M4 20 19 5M19 5h-5M19 5v5M4 20l1-4M4 20l4-1",
  mp5grenade: "M8 21V10c0-4 2-7 4-7s4 3 4 7v11zM8 16h8M8 11h8",
  energy: "M12 3a9 9 0 1 0 .01 0M12 8.2v.1M8.6 14v.1M15.4 14v.1",
  rocket: "M12 2l3 6v7l3 6H6l3-6V8zM9 9h6M9 15h6",
  frag: "M8 9h8l2 4-1 5-3 3h-4l-3-3-1-5zM10 9V5h5l3 3M7 14h10M12 9v12",
  satchel: "M5 8h14v12H5zM8 8V5h8v3M5 12h14M12 11v4",
  tripmine: "M3 9h11v9H3zM6 6h8v3M14 12h2v3h-2M17 13.5h5M6 13.5h4",
  snark: "M7 14c0-4 2-7 5-7s5 3 5 7-2 6-5 6-5-2-5-6zM7 14H3M17 14h4M8 18l-4 3M16 18l4 3M10 7 8 3M14 7l2-4",
  hornet: "M12 8c2 0 3 2 3 6s-1 7-3 7-3-3-3-7 1-6 3-6zM9 12h6M9 16h6M9 10C5 10 3 7 3 4c4 0 6 2 7 5M15 10c4 0 6-3 6-6-4 0-6 2-7 5",
};

const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const AmmoSketch = ({ ammo, className }: { ammo: Ammo; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} {...LINE} strokeWidth={ammo === "energy" ? 2.2 : 1.5} aria-hidden>
    <path d={LINES[ammo]} />
  </svg>
);

/** A suit, seen from the front: the shape of the figure on the right, 112 by 214. */
export const SUIT_PATH =
  "M42 14h28l7 9 17 7 8 26-2 22-3 27-8 18-6-3 3-24-2-20-4 24-3 10 6 32-4 26 2 44H61l-4-46-1-32-1 32-4 46H29l2-44-4-26 6-32-3-10-4-24-2 20 3 24-6 3-8-18-3-27-2-22 8-26 17-7z";

/** Somewhere in the facility: a corridor with lamps, for when there is no painting. */
export function Corridor({ xen }: { xen: boolean }) {
  const [far, wall, lamp] = xen ? ["#1b4a57", "#120d26", "#7fe0c0"] : ["#6b4a22", "#17120c", "#ffd08a"];
  return (
    <svg viewBox="0 0 538 405" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="far" cx=".5" cy=".42" r=".62">
          <stop offset="0" stopColor={far} />
          <stop offset="1" stopColor={wall} />
        </radialGradient>
        <radialGradient id="lamp">
          <stop offset="0" stopColor={lamp} stopOpacity=".8" />
          <stop offset="1" stopColor={lamp} stopOpacity="0" />
        </radialGradient>
        <pattern id="hazard" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <rect width="26" height="26" fill="#15110a" />
          <rect width="13" height="26" fill="#a87412" />
        </pattern>
      </defs>
      <rect width="538" height="405" fill="url(#far)" />
      <g stroke="#000" strokeOpacity=".5" strokeWidth="3" fill="none">
        {[0, 55, 98, 131, 156].map((d) => (
          <rect key={d} x={d * 1.35} y={d} width={538 - d * 2.7} height={405 - d * 2.15} />
        ))}
        <path d="M0 0l211 156M538 0 327 156M0 405l211-184M538 405 327 221" />
      </g>
      {!xen && <path d="M0 330l211-125v7L0 352zM538 330 327 205v7l211 140z" fill="url(#hazard)" opacity=".7" />}
      {[
        [269, 40, 120],
        [269, 98, 62],
        [269, 136, 34],
      ].map(([x, y, r]) => (
        <ellipse key={r} cx={x} cy={y} rx={r} ry={r! * 0.42} fill="url(#lamp)" />
      ))}
    </svg>
  );
}
