import { useSize } from "@mods/ui";
import { useRef, useState } from "react";
import { Picture, usePicture } from "../art/pictures.tsx";
import { box, dollars, room, used, worth } from "../logic/hold.ts";
import { Said } from "../parts/desk.tsx";
import { Glyph } from "../parts/glyphs.tsx";
import type { Crate, Packed } from "../protocol.ts";

const NAMES = { hold: "Hold", net: "Net" } as const;
const STATE = { fresh: "Fresh", stale: "Stale", rotting: "Rotting", infected: "Infected" } as const;
/** What an item lies on: sea green for fish, leather for gear, slate for the rest. */
const CLOTH = { fish: "#3f6a66", gear: "#6b4a2c", other: "#4d4a52" } as const;

/** The hold as it is packed, and a tag that says what it is worth. */
export function HoldScreen({ grids }: { grids: Crate[] }) {
  const [kind, setKind] = useState<Crate["kind"]>("hold");
  const [picked, setPicked] = useState<string>();
  const crate = grids.find((g) => g.kind === kind) ?? grids[0]!;
  const item = crate.items.find((i) => keyOf(i) === picked);
  return (
    <section className="flex h-full gap-2 portrait:flex-col">
      <Box crate={crate} picked={picked} onPick={(next) => setPicked(next === picked ? undefined : next)} />
      <aside className="flex w-[158px] shrink-0 flex-col gap-2 portrait:h-[178px] portrait:w-full portrait:flex-row">
        {grids.length > 1 && (
          <div className="flex shrink-0 gap-1.5 portrait:w-[92px] portrait:flex-col">
            {grids.map((g) => (
              <button
                key={g.kind}
                type="button"
                aria-pressed={g === crate}
                onClick={() => (setKind(g.kind), setPicked(undefined))}
                className={`brass h-11 flex-1 rounded-md text-[17px] font-semibold ${g === crate ? "" : "brightness-[.6]"}`}
              >
                {NAMES[g.kind]}
              </button>
            ))}
          </div>
        )}
        <div className="lies relative min-h-0 flex-1">
          <div className="paper tag flex h-full flex-col px-3.5 pb-3 landscape:pt-10 portrait:pl-12 portrait:pt-3">
            {item ? <Tag item={item} /> : <Total crate={crate} />}
          </div>
          <Cord />
        </div>
      </aside>
    </section>
  );
}

/** Two of a kind never lie in the same place. */
const keyOf = (item: Packed) => item.pic + item.cells[0]?.join();

/** The brass eyelet of the tag, and the cord it hangs on. */
const Cord = () => (
  <svg
    viewBox="0 0 90 44"
    className="pointer-events-none absolute -left-2.5 top-0 h-[44px] w-[90px] overflow-visible portrait:-left-6 portrait:top-1/2 portrait:-translate-y-1/2"
    aria-hidden
  >
    <circle cx="86" cy="23" r="9.500" fill="#d9a94f" stroke="#6b451a" strokeWidth="1.500" className="portrait:hidden" />
    <circle cx="86" cy="23" r="4.800" fill="#2b190d" className="portrait:hidden" />
    <circle cx="48" cy="22" r="9.500" fill="#d9a94f" stroke="#6b451a" strokeWidth="1.500" className="landscape:hidden" />
    <circle cx="48" cy="22" r="4.800" fill="#2b190d" className="landscape:hidden" />
    <path d="M-8 4Q18 24 44 9T86 23" fill="none" stroke="#5a3a1a" strokeWidth="4.500" strokeLinecap="round" className="portrait:hidden" />
    <path d="M-8 4Q18 24 44 9T86 23" fill="none" stroke="#dcb77a" strokeWidth="2.600" strokeLinecap="round" className="portrait:hidden" />
  </svg>
);

function Box({ crate, picked, onPick }: { crate: Crate; picked: string | undefined; onPick: (key: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useSize(ref);
  const area = used(crate.cells);
  const cell = size && area.w ? Math.floor(Math.min((size.width - 32) / area.w, (size.height - 32) / area.h, 58)) : 0;
  return (
    <div ref={ref} className="lies relative min-h-0 min-w-0 flex-1">
      <div className="crate flex h-full items-center justify-center">
        <div className="relative" style={{ width: area.w * cell, height: area.h * cell }}>
          {crate.cells.flatMap((row, y) =>
            [...row].map(
              (kind, x) =>
                kind !== "." && (
                  <span
                    key={`${x},${y}`}
                    className="cell absolute"
                    style={{ left: (x - area.x) * cell, top: (y - area.y) * cell, width: cell, height: cell }}
                  />
                ),
            ),
          )}
          {crate.items.map((item) => (
            <Lying key={keyOf(item)} item={item} cell={cell} from={area} on={keyOf(item) === picked} onPick={() => onPick(keyOf(item))} />
          ))}
          {crate.cells.flatMap((row, y) =>
            [...row].map(
              (kind, x) =>
                kind === "x" && (
                  <svg
                    key={`${x},${y}`}
                    viewBox="0 0 20 20"
                    className="pointer-events-none absolute"
                    style={{ left: (x - area.x) * cell, top: (y - area.y) * cell, width: cell, height: cell }}
                  >
                    <path
                      d="M10 .8l2 4 4-2.600-.6 4.600 4 1-3 3 2.200 4-4.600.4-1 4-3.400-3.200-4 2.600-.2-4.800-4.600-1 3.200-3-1.600-4.400 4.600.2z"
                      fill="#130a06"
                      stroke="#e0ac6a"
                      strokeWidth=".7"
                    />
                    <path d="M5.500 6l9 8.500M14.500 5.500L6 14.500" stroke="#d4493a" strokeWidth="2.600" />
                  </svg>
                ),
            ),
          )}
        </div>
      </div>
    </div>
  );
}

/** One item over its cells, turned the way it was packed. */
function Lying({ item, cell, from, on, onPick }: { item: Packed; cell: number; from: { x: number; y: number }; on: boolean; onPick: () => void }) {
  const b = box(item);
  const turned = item.turn % 180 !== 0;
  const [w, h] = [b.w * cell, b.h * cell];
  const drawn = usePicture(item.pic) !== undefined;
  const mine = new Set(item.cells.map((c) => c.join()));
  const edge = on ? "#fff0bd" : drawn ? "rgb(44 24 10 / .75)" : "rgb(20 12 8 / .8)";
  return (
    <button
      type="button"
      onClick={onPick}
      className={`absolute ${on ? "z-10" : ""}`}
      style={{ left: (b.x - from.x) * cell, top: (b.y - from.y) * cell, width: w, height: h }}
    >
      <Said>{item.name ?? "Unnamed"}</Said>
      {item.cells.map(([x, y]) => (
        <i
          key={`${x},${y}`}
          className="absolute"
          style={{
            left: (x - b.x) * cell,
            top: (y - b.y) * cell,
            width: cell,
            height: cell,
            backgroundColor: drawn ? (on ? "rgb(255 236 180 / .5)" : `${CLOTH[item.kind]}8c`) : CLOTH[item.kind],
            backgroundImage: "linear-gradient(150deg, rgb(255 240 210 / .2), transparent 55%, rgb(0 0 0 / .22))",
            borderStyle: "solid",
            borderColor: edge,
            borderWidth: `${mine.has(`${x},${y - 1}`) ? 0 : 2}px ${mine.has(`${x + 1},${y}`) ? 0 : 2}px ${mine.has(`${x},${y + 1}`) ? 0 : 2}px ${mine.has(`${x - 1},${y}`) ? 0 : 2}px`,
          }}
        />
      ))}
      <Picture
        name={item.pic}
        className={`absolute max-w-none drop-shadow-[0_3px_2px_rgb(0_0_0/.6)] ${item.fresh === "rotting" ? "brightness-75 saturate-50 sepia-[.4]" : ""}`}
        style={{
          width: (turned ? h : w) - 4,
          height: (turned ? w : h) - 4,
          left: "50%",
          top: "50%",
          transform: `translate(-50%, -50%) rotate(${-item.turn}deg)`,
        }}
      >
        <span className="absolute inset-0 flex items-center justify-center text-ink">
          {item.kind === "fish" ? <Glyph name="fish" className="h-[68%] w-[68%]" /> : <Glyph name="hold" className="h-[58%] w-[58%]" />}
        </span>
      </Picture>
      {item.fresh && item.fresh !== "fresh" && (
        <Smell fresh={item.fresh} at={{ left: ((item.cells[0]?.[0] ?? b.x) - b.x) * cell + 1, top: ((item.cells[0]?.[1] ?? b.y) - b.y) * cell + 1 }} />
      )}
    </button>
  );
}

const Smell = ({ fresh, at }: { fresh: "stale" | "rotting" | "infected"; at: { left: number; top: number } }) => (
  <span
    className={`absolute flex h-[19px] w-[19px] items-center justify-center rounded-full border border-[#1b110a] ${fresh === "stale" ? "bg-[#e0b75a] text-[#33220e]" : fresh === "rotting" ? "bg-[#a63a2a] text-[#fbeed2]" : "bg-[#57367a] text-[#f0ddff]"}`}
    style={at}
  >
    <Glyph name={fresh} className="h-[14px] w-[14px]" />
  </span>
);

function Total({ crate }: { crate: Crate }) {
  const { sum, known, unsold } = worth(crate.items);
  const { all, taken } = room(crate);
  return (
    <>
      <h2 className="font-display text-[24px] leading-none">{crate.kind === "net" ? "In the net" : "On board"}</h2>
      {!crate.items.length && <p className="mt-2 text-[17px] leading-tight">{crate.kind === "net" ? "The net is empty." : "Nothing yet."}</p>}
      {known > 0 && <p className="mt-2 text-[15px] leading-tight text-[rgb(var(--faded))]">worth about</p>}
      {known > 0 && <p className="text-[27px] font-bold leading-tight tabular-nums">{dollars(sum)}</p>}
      {unsold > 0 && (
        <p className="mt-1.5 text-[15px] leading-tight">
          {known > 0 ? "and " : ""}
          {unsold} you never sold: price unknown
        </p>
      )}
      <p className="mt-auto border-t border-dashed border-[rgb(var(--faded))] pt-2 text-[15px] leading-tight">
        <b className="text-[19px]">{taken}</b> of {all} cells full
      </p>
      {crate.items.length > 0 && <p className="text-[15px] leading-tight text-[rgb(var(--faded))] portrait:hidden">Tap an item to read its tag.</p>}
    </>
  );
}

function Tag({ item }: { item: Packed }) {
  return (
    <div className="fade-list -my-1 h-full py-1">
      <Picture
        name={item.pic}
        className="mx-auto mb-1.5 h-[74px] w-full drop-shadow-[0_3px_2px_rgb(60_36_14/.6)] portrait:float-right portrait:ml-2 portrait:w-[110px]"
      />
      <h2 className="font-display text-[23px] leading-[1.02]">{item.name ?? "Unnamed"}</h2>
      {item.worth !== undefined && <p className="mt-1 text-[24px] font-semibold leading-tight tabular-nums">{dollars(item.worth)}</p>}
      {item.unsold && <p className="mt-1 text-[15px] leading-tight">Price unknown until you sell one.</p>}
      {item.size && (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 text-[17px]">
          <span className="whitespace-nowrap">{item.size}</span>
          {item.trophy && (
            <span className="flex items-center gap-1 text-[15px] font-semibold text-[#8a5a12]">
              <Glyph name="trophy" className="h-5 w-5" /> Trophy
            </span>
          )}
        </p>
      )}
      {item.fresh && (
        <p className={`mt-1 text-[17px] font-semibold ${item.fresh === "rotting" ? "text-[#9b2c1d]" : item.fresh === "infected" ? "text-[#57367a]" : ""}`}>
          {STATE[item.fresh]}
        </p>
      )}
      {item.wear !== undefined && <p className="mt-1 text-[16px]">{Math.round(item.wear * 100)}% left in it</p>}
      {item.broken && <p className="mt-1 text-[16px] font-semibold text-[#9b2c1d]">Lies on a broken cell</p>}
    </div>
  );
}
