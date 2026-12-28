import type { Member, Unit } from "../protocol.ts";
import { useFace } from "./art.tsx";

/** A framed portrait from the player's own game. Until there is one, a figure with the first letters of the name. */
export function Face({ of, name, size, side }: { of: Unit | Member; name: string; size: number; side?: "ally" | "enemy" }) {
  const picture = useFace(of);
  return (
    <span
      className={`face block ${size > 100 ? "face-large" : ""}`}
      style={{ width: size, height: size, ...(picture && { backgroundImage: `url(${picture})`, backgroundPosition: "50% 45%" }) }}
    >
      {!picture && (
        <b
          aria-hidden
          className="absolute inset-x-0 text-center font-extrabold text-[#f3e9cc]"
          style={{ fontSize: size > 100 ? 40 : 19, lineHeight: 1, bottom: side ? size * 0.21 : size * 0.13, textShadow: "0 2px 3px #000, 0 0 4px #000" }}
        >
          {name.slice(0, 2)}
        </b>
      )}
      {side && (
        /* friend and foe differ in shape too, not in colour alone */
        <svg aria-hidden viewBox="0 0 48 48" className="absolute inset-0 z-[1]">
          <path
            d={side === "ally" ? "M3 40H45V45H3Z" : "M3 41L8 36L13 41L18 36L24 41L30 36L35 41L40 36L45 41V45H3Z"}
            fill={side === "ally" ? "#5f8fd0" : "#b9483a"}
            stroke="#120c08"
          />
        </svg>
      )}
    </span>
  );
}
