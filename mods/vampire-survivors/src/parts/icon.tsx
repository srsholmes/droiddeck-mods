import type { Cut } from "../art/art.ts";
import { useArt } from "../art/use-art.ts";
import type { Item } from "../logic/gear.ts";

/** Pixel art only looks right when each of its pixels covers a whole number of the screen's. */
function whole(cut: Cut, box: number) {
  const dots = window.devicePixelRatio || 1;
  const times = Math.max(1, Math.floor((box * dots) / Math.max(cut.w, cut.h)));
  return { width: (cut.w * times) / dots, height: (cut.h * times) / dots };
}

export function Pixels({ cut, box, className = "" }: { cut: Cut; box: number; className?: string }) {
  return <img src={cut.url} alt="" draggable={false} style={whole(cut, box)} className={`pixel max-w-none ${className}`} />;
}

const initials = (name: string) =>
  name
    .split(/[\s-]+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** A weapon or passive in its slot; its letters when there is no picture. `secret` shows a question mark. */
export function Icon({ item, box = 40, dim, secret, glow }: { item?: Item; box?: number; dim?: boolean; secret?: boolean; glow?: boolean }) {
  const { icons } = useArt();
  const cut = item?.art ? icons.get(item.art.replace(/\.png$/, "")) : undefined;
  return (
    <span className={`slot ${glow ? "slot-glow" : ""}`} style={{ width: box, height: box, fontSize: box * 0.42 }}>
      {secret || !item ? (
        <b className="text-[1.5em] leading-none">?</b>
      ) : cut ? (
        <Pixels cut={cut} box={box - 6} className={dim ? "unlit" : "lit"} />
      ) : (
        <b className={dim ? "opacity-50" : ""}>{initials(item.name ?? "?")}</b>
      )}
    </span>
  );
}

/** The game's treasure chest. It opens a crack shortly before the real one comes. */
export function Chest({ box, open, dim }: { box: number; open?: boolean; dim?: boolean }) {
  const { parts } = useArt();
  const cut = parts.get(open ? "TreasureOpen_03" : "TreasureIdle_01");
  return (
    <span className={`grid shrink-0 place-items-center ${dim ? "opacity-40 grayscale" : "chest"}`} style={{ width: box, height: box }}>
      {cut ? <Pixels cut={cut} box={box} /> : <span className={`chest-drawn ${open ? "chest-open" : ""}`} style={{ width: box * 0.8, height: box * 0.62 }} />}
    </span>
  );
}
