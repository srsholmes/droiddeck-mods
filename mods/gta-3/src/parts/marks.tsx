import { Picture } from "@mods/gta-de/react";
import type { Blip } from "@mods/gta-de";
import { COLOURS, ICONS } from "../data/icons.ts";

const INK = "#05080c";
/** A marker of the game: its own picture, else a shape for each kind, so colour is never the only difference. */
export function Marker({ blip }: { blip: Blip }) {
  const icon = ICONS[blip.icon];
  const colour = COLOURS[blip.colour] ?? "#f4f1e8";
  const shape =
    icon && !icon.shop ? (
      <span className="inked grid h-full place-items-center text-2xl font-bold" style={{ color: "#ffe9a8" }}>
        {icon.name[0]}
      </span>
    ) : (
      <svg viewBox="-12 -12 24 24" className="h-full w-full">
        {blip.kind === 1 ? (
          <path d="M0-9 9 0 0 9-9 0Z" fill={colour} stroke={INK} strokeWidth="3" />
        ) : blip.kind === 2 ? (
          <circle r="7" fill={colour} stroke={INK} strokeWidth="3" />
        ) : (
          <rect x="-7" y="-7" width="14" height="14" fill={icon ? "#7fb7e8" : colour} stroke={INK} strokeWidth="3" />
        )}
      </svg>
    );
  return icon ? <Picture name={`T_radar_${icon.file}_BC`} className="h-full w-full" instead={shape} /> : shape;
}

export function Arrow({ colour, size = 44, turn = 0 }: { colour: string; size?: number; turn?: number }) {
  return (
    <svg width={size} height={size} viewBox="-23 -23 46 46" style={{ transform: `rotate(${turn}deg)` }} aria-hidden>
      <path d="M0-20 15 15 0 6-15 15Z" fill={colour} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function Stars({ count }: { count: number }) {
  const size = count > 2 ? 36 : 24;
  return (
    <div role="img" aria-label={`${count} of 6 stars`} className="flex">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="-13 -13 26 26">
          <path
            d="M0-11 3.2-3.6 11-3.2 5 2 7 10 0 5.6-7 10-5 2-11-3.2-3.2-3.6Z"
            fill={i < count ? "#f2a81d" : "#0a1118"}
            stroke={i < count ? INK : "#7d93a6"}
            strokeWidth={i < count ? 2.4 : 1.4}
          />
        </svg>
      ))}
    </div>
  );
}
