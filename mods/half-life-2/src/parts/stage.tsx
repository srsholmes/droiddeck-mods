import type { ReactNode } from "react";
import { painting, usePicture } from "../art/library.ts";

/** Stand-in light for each painting while there is none: sky, ground and lamp of the same place. */
const LIGHT: Record<number, [string, string, string]> = {
  1: ["#8a7a5c", "#2a2119", "#d9b978"],
  2: ["#8d8c78", "#23261b", "#d8d2b4"],
  3: ["#1d2c3a", "#0a0d0d", "#6f8a4a"],
  4: ["#9aa3a3", "#3a3a30", "#dfe4e0"],
  5: ["#173236", "#070c0d", "#5fa8a4"],
  6: ["#6d7683", "#241f1b", "#b9b4a6"],
  7: ["#173026", "#05090a", "#5fae8a"],
};

/** The painting of the part of the game you are in, darkened where text sits. */
export function Stage({ place, danger, children }: { place: number; danger?: boolean; children: ReactNode }) {
  const url = usePicture(painting(place));
  const [sky, ground, lamp] = LIGHT[place] ?? LIGHT[1]!;
  return (
    <div className="relative isolate h-full overflow-hidden">
      <div className="absolute inset-0 -z-10 overflow-hidden" data-clip>
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(55% 45% at 62% 20%, ${lamp}, transparent 75%), linear-gradient(${sky}, ${ground} 72%)` }}
        />
        {url && <img src={url} alt="" className="absolute inset-0 h-full w-full scale-105 object-cover" />}
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_22%,transparent_30%,rgb(0_0_0/0.55))]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgb(0_0_0/0.28),transparent_30%,rgb(0_0_0/0.35)_60%,rgb(0_0_0/0.72))]" />
        {danger && <div className="absolute inset-0 bg-[radial-gradient(75%_75%_at_50%_45%,transparent_40%,rgb(190_24_0/0.55))]" />}
      </div>
      {children}
    </div>
  );
}
