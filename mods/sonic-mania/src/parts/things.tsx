import { useContext, type CSSProperties } from "react";
import type { RingState } from "../logic/rings.ts";
import { nameOf } from "../logic/view.ts";
import { Piece, Pieces } from "./piece.tsx";

/** The four stripes of a title card, upright in a strip. */
export const Bars = () => (
  <span className="bars" aria-hidden>
    {["--orange", "--red", "--white", "--teal"].map((c) => (
      <i key={c} style={{ background: `var(${c})` }} />
    ))}
  </span>
);

/** Size of a plain drawing, which shrinks on a narrow panel as the pieces do. */
const sized = (width: number, height: number) => ({ "--w": width, "--h": height }) as CSSProperties;

const PlainRing = ({ size }: { size: number }) => (
  <svg data-icon className="piece" style={sized(size, size)} viewBox="0 0 20 20" aria-hidden>
    <circle cx="10" cy="10" r="7" fill="none" stroke="#ffd21c" strokeWidth="4" />
  </svg>
);
export const SmallRing = () => <Piece name="ring" plain={<PlainRing size={15} />} />;
export const GiantRing = ({ state = "open" }: { state?: RingState }) => (
  <span className={state === "used" ? "used" : state === "unknown" ? "opacity-50" : ""}>
    <Piece name="giant" plain={<PlainRing size={28} />} />
  </span>
);

const COLOURS = ["#67c51b", "#e3cf4d", "#8a86e8", "#c03cc0", "#cfd3dc", "#35b6e0", "#e8412f"];
/** All seven in the game's own order; those not won are empty shapes. */
export function Emeralds({ won, size }: { won: readonly number[]; size: number }) {
  /** The game's empty place is a black line, for a light page. */
  const black = useContext(Pieces).has("emerald");
  const width = (22 * size) / (window.devicePixelRatio || 1);
  return (
    <span className="flex" style={{ gap: size * 1.2 }} role="img" aria-label={`${won.length} of 7 Chaos Emeralds`}>
      {COLOURS.map((colour, i) => {
        const have = won.includes(i);
        const plain = (
          <svg data-icon className="piece" style={sized(width, (width * 16) / 22)} viewBox="0 0 22 16">
            <path d="M5 1h12l4 5-10 9L1 6z" fill={have ? colour : "none"} stroke={have ? "#0a0a10" : "#8b91a8"} strokeWidth="1.5" />
          </svg>
        );
        return (
          <span key={i} style={!have && black ? { filter: "invert(1) brightness(.62)" } : undefined}>
            <Piece name={have ? `emerald${i}` : "emerald"} size={size} plain={plain} />
          </span>
        );
      })}
    </span>
  );
}

export const Head = ({ who }: { who: number }) => (
  <Piece
    name={`head${who}`}
    label={nameOf(who)}
    plain={
      <span data-icon className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#3050a8] text-[20px]" title={nameOf(who)}>
        {nameOf(who)[0]}
      </span>
    }
  />
);
