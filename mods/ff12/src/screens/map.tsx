import { useDrag, useSize, type Size } from "@mods/ui";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTopic } from "../companion.ts";
import type { Region } from "../art/region-ink.ts";
import { PX } from "../art/region.ts";
import { isInked, paintSheet, soon } from "../art/paint.ts";
import { bytes } from "../logic/bits.ts";
import { beside, camera, heading, readable, ZOOMS, type Rect } from "../logic/camera.ts";
import { direction } from "../logic/directions.ts";
import type { Story } from "../logic/gates.ts";
import { frame, standing, view, type NoMap, type Part, type View } from "../logic/map.ts";
import { useArtFailure, useLibrary, useRegion, useRegionAbsent, useSymbol } from "../parts/art.tsx";
import { PartyStrip, TargetPlate } from "../parts/strip.tsx";
import { useSettings } from "../settings.ts";

const NO_MAP: Record<NoMap, string> = {
  none: "The game has no map of this place.",
  floors: "This place has several floors. The game’s own map tells them apart, this one can’t yet.",
  size: "The map of this place is of a kind this page can’t draw yet.",
};

/** The explored ground around you, where to go, whom you fight and how the party is. */
export function MapScreen() {
  const [here, seen, fresh, switches, foes] = [useTopic("here"), useTopic("seen"), useTopic("fresh"), useTopic("story"), useTopic("target")?.foes];
  const art = useTopic("art");
  const library = useLibrary();
  const failure = useArtFailure();
  const { hints } = useSettings();
  /* the story's counter is gone for a moment while an area loads: the last one still counts */
  const [told, keep] = useState(switches?.scenario);
  const scenario = switches && (switches.scenario ?? told);
  if (scenario !== told) keep(scenario);
  const story = useMemo<Story | undefined>(
    () =>
      switches && {
        flags: bytes(switches.flags),
        scenario,
        exit: switches.exit,
      },
    [switches, scenario],
  );
  const [map, slot] = [here?.map, here?.slot];
  const at = library?.layouts.flatMap((l, i) => (l.places.some((p) => p.map === map) ? [i] : []));
  const index = at && (at[0] ?? -1);
  const region = useRegion(index === undefined || index < 0 ? undefined : index);
  const absent = useRegionAbsent(index);
  const drawn = useMemo(() => {
    if (!library || !region || typeof region === "string" || map === undefined || index === undefined) return undefined;
    if (at && at.length > 1) return "floors";
    const { layouts, slots, exits, gates } = library;
    return view({ file: region, layout: layouts[index], slots, exitNames: exits, gates }, { map, slot, seen, fresh, story });
  }, [library, region, index, map, slot, seen, fresh, story]);

  const name = map === undefined ? undefined : library?.areas.get(map);
  const next = library && direction(library.directions, story, library.gates);
  let missing: string | undefined;
  if (typeof drawn === "string") missing = NO_MAP[drawn];
  else if (!drawn)
    missing =
      region === "failed" || failure || absent || (art?.state === "failed" && !library) || (library && !library.layouts.length)
        ? "The map could not be read from the game’s files. Setup says why."
        : library && index === -1
          ? NO_MAP.none
          : "Unrolling the map …";
  const top = useRef<HTMLElement>(null);
  const header = useSize(top)?.height ?? 58;
  return (
    <main className="absolute inset-0">
      <div data-clip className="absolute inset-0 overflow-hidden">
        <div className="parchment absolute -inset-1" />
      </div>
      {drawn && typeof drawn !== "string" && region && typeof region !== "string" ? (
        <Land key={map} region={region} view={drawn} here={here} hints={hints} above={header + 6} below={foes?.length ? (hints ? 154 : 136) : 84} />
      ) : (
        <p className="absolute inset-0 grid place-items-center px-16 pb-4 text-center text-[21px] leading-[26px] text-[rgb(var(--sepia))]">{missing}</p>
      )}
      <header ref={top} className="pointer-events-none absolute left-2.5 right-2.5 top-2.5">
        <div className="plate w-fit max-w-full px-3.5 py-1.5">
          <h1 className="title struck truncate text-[22px] leading-[26px]">{name ?? (library ? "Unnamed place" : "…")}</h1>
          {next && <p className="text-[17px] leading-[20px] text-ink">{next}</p>}
        </div>
      </header>
      <footer className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex flex-col gap-2">
        <div className="flex gap-2">
          {foes?.slice(0, 2).map((foe) => (
            <TargetPlate key={foe.handle} foe={foe} hints={hints} names={library?.names} />
          ))}
        </div>
        <PartyStrip names={library?.names} />
      </footer>
    </main>
  );
}

type Here = NonNullable<Parameters<typeof standing>[0]>;
function Land({
  region,
  view,
  here,
  hints,
  above,
  below,
}: {
  region: Region;
  view: View;
  here: Here | undefined;
  hints: boolean;
  above: number;
  below: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  const size = useSize(box);
  const [zoom, change] = useState(1);
  const [pan, move] = useState({ x: 0, y: 0 });
  const mine = view.parts[0]!;
  const sheet = region.sheets[mine.sheet]!;
  const spot = here && standing(here, sheet);
  const you = spot && { x: mine.x + spot.x, y: mine.y + spot.y };
  const drag = useDrag({
    onMove: (dx, dy) => move((p) => ({ x: p.x + dx, y: p.y + dy })),
  });
  const moved = pan.x !== 0 || pan.y !== 0;
  return (
    <>
      <div ref={box} data-clip className="absolute inset-2 touch-none overflow-hidden" {...drag}>
        {size && <Drawn {...{ region, view, hints, size, you, pan, above, below }} zoom={ZOOMS[zoom]!} />}
      </div>
      <div className="absolute right-2.5 flex flex-col gap-1.5" style={{ top: above + 18 }}>
        {(
          [
            ["+", "Nearer", 1],
            ["−", "Farther", -1],
          ] as const
        ).map(([sign, words, step]) => (
          <button
            key={sign}
            type="button"
            aria-label={words}
            disabled={!ZOOMS[zoom + step]}
            onClick={() => change(zoom + step)}
            className="plate press grid h-[44px] w-[44px] place-items-center font-[system-ui] text-[24px] disabled:text-muted/40"
          >
            {sign}
          </button>
        ))}
        {moved && (
          <button type="button" aria-label="Back to you" onClick={() => move({ x: 0, y: 0 })} className="plate press grid h-[44px] w-[44px] place-items-center">
            <i className="you h-7 w-7" />
          </button>
        )}
      </div>
    </>
  );
}

const LABEL = 21;
interface Looks {
  region: Region;
  view: View;
  hints: boolean;
  size: Size;
  you: { x: number; y: number } | undefined;
  pan: { x: number; y: number };
  zoom: number;
  /** Px the name takes at the top. */
  above: number;
  /** Px the party and the target take at the bottom. */
  below: number;
}
function Drawn({ region, view, hints, size, you, pan, zoom, above, below }: Looks) {
  const mine = view.parts[0]!;
  const sheet = region.sheets[mine.sheet]!;
  const ground = useMemo(() => {
    const whole = hints ? { ...mine, explored: mine.explored.map((row) => row.map(() => true)) } : mine;
    return frame(
      whole,
      sheet,
      region.inked[mine.sheet]!,
      view.exits.filter((e) => e.here && (e.reached || hints)),
    );
  }, [mine, sheet, region, hints, view.exits]);
  const around = you ? grown(ground, you) : ground;
  const free: Rect = {
    x: 14,
    y: above,
    width: size.width - 28,
    height: size.height - above - below,
  };
  const cam = camera(around, free, you, zoom, pan);
  const px = (v: number) => v * cam.scale;

  const was = useRef(you);
  const [turn, face] = useState<number>();
  useLayoutEffect(() => {
    if (!you) return;
    const to = heading(was.current, you);
    was.current = you;
    if (to !== undefined) face((now = to) => now + ((((to - now + 540) % 360) + 360) % 360) - 180);
  }, [you?.x, you?.y]);

  /* the buttons at the right; the third is there once the map was moved */
  const buttons = { x: size.width - 50, y: above + 8, width: 50, height: pan.x || pan.y ? 150 : 100 };
  const labels = view.exits
    .filter((e) => e.reached || hints)
    .map((e) => {
      const width = 8.6 * e.name.length + 8;
      const y = cam.y + px(e.ly) - LABEL / 2;
      return { ...e, x: beside(cam.x + px(e.lx), y, width, LABEL, size.width, buttons), y, width, height: LABEL };
    });
  const shown = readable(
    labels,
    {
      x: 0,
      y: above - 4,
      width: size.width,
      height: size.height - above - below + 12,
    },
    [buttons, ...(you ? [{ x: cam.x + px(you.x) - 16, y: cam.y + px(you.y) - 16, width: 32, height: 32 }] : [])],
  );
  return (
    <div className={`absolute left-0 top-0 ${pan.x || pan.y ? "" : "follows"}`} style={{ transform: `translate(${cam.x}px, ${cam.y}px)` }}>
      {[...view.parts].reverse().map((p) => (
        <Ground key={p.map} region={region} part={p} rest={hints && p.here ? 74 : 0} scale={cam.scale} />
      ))}
      <svg
        className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible"
        stroke="#4a2410"
        strokeWidth={3}
        strokeDasharray="1 7"
        strokeLinecap="round"
      >
        {[...view.ways, ...view.exits.flatMap((e) => (e.way && (e.reached || hints) ? [e.way] : []))].map((w) => (
          <line key={`${w.ax} ${w.ay} ${w.bx} ${w.by}`} x1={px(w.ax)} y1={px(w.ay)} x2={px(w.bx)} y2={px(w.by)} />
        ))}
      </svg>
      <svg className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible" stroke="#4a2410" strokeWidth={1.6} strokeLinecap="round">
        {view.symbols.map(({ way: w, type, x, y }) => w && <line key={`${type} ${x} ${y}`} x1={px(w.ax)} y1={px(w.ay)} x2={px(w.bx)} y2={px(w.by)} />)}
      </svg>
      {view.symbols.map((s) => (
        <MapSymbol key={`${s.type} ${s.x} ${s.y}`} type={s.type} x={px(s.x)} y={px(s.y)} />
      ))}
      {shown.map((e) => (
        <span
          key={`${e.name} ${e.lx} ${e.ly}`}
          className={`on-paper absolute whitespace-nowrap text-center text-[17px] leading-[21px] ${e.shut ? "opacity-55" : ""}`}
          style={{ left: e.x - cam.x, top: e.y - cam.y, width: e.width }}
        >
          {e.name}
        </span>
      ))}
      {you && (
        <i
          className={`${turn === undefined ? "you you-still" : "you"} absolute left-0 top-0 h-[42px] w-[42px]`}
          style={{
            transform: `translate(${px(you.x) - 21}px, ${px(you.y) - 21}px) rotate(${turn ?? 0}deg)`,
          }}
        />
      )}
    </div>
  );
}
/** The frame with you in it, when you stand on ground that is not recorded yet. */
function grown(r: Rect, { x, y }: { x: number; y: number }): Rect {
  const [x0, y0, x1, y1] = [Math.min(r.x, x - 8), Math.min(r.y, y - 8), Math.max(r.x + r.width, x + 8), Math.max(r.y + r.height, y + 8)];
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** One area's ink. Drawn again only when its explored tiles change. */
function Ground({ region, part, rest, scale }: { region: Region; part: Part; rest: number; scale: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sheet = region.sheets[part.sheet]!;
  const tiles = part.explored.map((row) => row.map(Number).join("")).join();
  useLayoutEffect(() => {
    const paint = () => canvas.current && paintSheet(canvas.current, sheet, part.explored, part.here, rest);
    if (!part.here && !isInked(sheet, false)) return soon(paint);
    paint();
  }, [sheet, tiles, part.here, rest]);
  return (
    <canvas
      ref={canvas}
      className="absolute"
      style={{
        left: part.x * scale,
        top: part.y * scale,
        width: (sheet.width / PX) * scale,
        height: (sheet.height / PX) * scale,
      }}
    />
  );
}

function MapSymbol({ type, x, y }: { type: number; x: number; y: number }) {
  const src = useSymbol(type);
  return src ? (
    <img
      src={src}
      alt=""
      draggable={false}
      className="absolute h-[26px] w-[26px] max-w-none object-contain drop-shadow-[1px_2px_2px_#0009]"
      style={{ left: x - 13, top: y - 13 }}
    />
  ) : null;
}
