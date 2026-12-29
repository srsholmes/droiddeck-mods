import { useDrag, useSize } from "@mods/ui";
import { useRef, useState, type ReactNode } from "react";
import { Picture, usePicture } from "../art/pictures.tsx";
import { aside, boatPicture, FIRST, inView, kept, LAST, letters, namesDocks, numbers, scaleOf, sector, type Point } from "../logic/chart.ts";
import { Said } from "../parts/desk.tsx";
import { Glyph, type GlyphName } from "../parts/glyphs.tsx";
import type { Boat, Chart, Marks } from "../protocol.ts";

const BAND = 27;
type Size = { width: number; height: number };

/** The paper chart, always open. The boat stays in the middle until the player drags the sheet. */
export function ChartScreen({ chart, boat, marks }: { chart: Chart; boat: Boat | undefined; marks: Marks | undefined }) {
  const frame = useRef<HTMLDivElement>(null);
  const view = useSize(frame);
  const [step, setStep] = useState(FIRST);
  const [held, setHeld] = useState<Point>();
  const following = !held && boat !== undefined;
  const at = kept(held ?? boat ?? { x: 0, y: 0 }, chart, step);
  const scale = view ? scaleOf(step, chart, view) : 1;
  const drag = useDrag({
    onMove: (dx, dy) => step < LAST && setHeld((was) => kept({ x: (was ?? at).x - dx / scale, y: (was ?? at).y + dy / scale }, chart, step)),
  });
  /** From the middle of the view, px. The sheet itself moves, so that it can glide. */
  const put = (p: Point) => ({ left: p.x * scale, top: -p.y * scale });
  const glide = following ? "transition-transform duration-500 ease-linear" : "";
  const here = boat && sector(boat, chart);

  return (
    <section className="h-full">
      <div className="relative h-full" data-clip>
        {/* The sheet casts its shadow alone: around the moving map it would be drawn anew in every frame. */}
        <div className="lies absolute inset-0">
          <div className="paper torn h-full" />
        </div>
        <div
          ref={frame}
          className="absolute right-2.5 top-2.5 touch-none overflow-hidden border-2 border-[#574733]"
          style={{ left: BAND + 6, bottom: BAND + 4 }}
          data-clip
          {...drag}
        >
          {view && (
            // A sheet of its own for each step: one that was kept would glide in from where it lay at the old size.
            <div
              key={step}
              className={`absolute will-change-transform ${glide}`}
              style={{ left: view.width / 2, top: view.height / 2, transform: `translate(${-at.x * scale}px, ${at.y * scale}px)` }}
            >
              <Sheet chart={chart} scale={scale} step={step} at={at} view={view} />
              {marks && <Marked marks={marks} scale={scale} at={at} view={view} close={namesDocks(step)} />}
              <Names chart={chart} step={step} scale={scale} at={at} view={view} />
              {boat && (
                <div className="absolute transition-all duration-500 ease-linear" style={put(boat)}>
                  <Picture
                    name={boatPicture(boat.heading)}
                    className="absolute h-[58px] w-[58px] max-w-none -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_2px_2px_rgb(60_40_20/.7)]"
                  >
                    <svg viewBox="-20 -20 40 40" className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2" style={{ rotate: `${boat.heading}deg` }}>
                      <path d="M0-17Q9-6 8 13H-8Q-9-6 0-17z" fill="#a8743c" stroke="#fbf0d4" strokeWidth="2.500" />
                      <path d="M-4 1h8v7h-8z" fill="#5a3a1c" />
                    </svg>
                  </Picture>
                </div>
              )}
            </div>
          )}
        </div>
        {view && (
          <>
            <Band className="bottom-1 h-[27px]" style={{ left: BAND + 6, right: 10 }}>
              {letters(chart).map((t) => (
                <Mark
                  key={t.text}
                  along={view.width / 2 + (t.at - at.x) * scale + 2}
                  room={view.width}
                  side="left"
                  text={t.text}
                  cell={(chart.w / chart.cols) * scale}
                  here={here?.startsWith(t.text)}
                />
              ))}
            </Band>
            <Band className="left-1 top-2.5 w-[27px]" style={{ bottom: BAND + 4 }}>
              {numbers(chart).map((t) => (
                <Mark
                  key={t.text}
                  along={view.height / 2 - (t.at - at.y) * scale + 2}
                  room={view.height}
                  side="top"
                  text={t.text}
                  cell={(chart.h / chart.rows) * scale}
                  here={here?.slice(1) === t.text}
                />
              ))}
            </Band>
          </>
        )}
        {/* The corner has curled up. */}
        <svg viewBox="0 0 34 34" className="absolute -bottom-px -left-px h-[34px] w-[34px]" aria-hidden>
          <path d="M0 0L34 34H0z" fill="#3a2517" />
          <path d="M0 0L34 34Q17 27 15 17 9 15 0 0z" fill="#efe3c4" stroke="#6b5031" strokeWidth=".8" />
        </svg>
        <div className="absolute right-4 top-4 flex flex-col gap-1.5">
          <Knob glyph="plus" name="Closer" off={step === 0} onPress={() => setStep(step - 1)} />
          <Knob glyph="minus" name="Farther" off={step === LAST} onPress={() => setStep(step + 1)} />
          <Knob glyph="chart" name={step === LAST ? "Close by" : "Whole chart"} on={step === LAST} onPress={() => setStep(step === LAST ? FIRST : LAST)} />
          {held && boat && <Knob glyph="boat" name="Back to the boat" onPress={() => setHeld(undefined)} />}
        </div>
      </div>
    </section>
  );
}

const Band = ({ className, style, children }: { className: string; style: object; children: ReactNode }) => (
  <div
    className={`absolute overflow-hidden border-2 border-[#574733] bg-[#6d957b] text-[#1f2d22] shadow-[inset_0_0_8px_rgb(40_60_44/.75)] ${className}`}
    style={style}
    data-clip
    aria-hidden
  >
    {children}
  </div>
);

/** One letter or number on the edge, between two lines. Half ones at the ends are left out. */
function Mark({
  along,
  cell,
  room,
  side,
  text,
  here,
}: {
  along: number;
  cell: number;
  room: number;
  side: "left" | "top";
  text: string;
  here: boolean | undefined;
}) {
  const across = side === "left" ? "inset-y-0 w-0.5" : "inset-x-0 h-0.5";
  return (
    <>
      {cell > 30 && <i className={`absolute bg-[#574733]/70 ${across}`} style={{ [side]: along - cell / 2 - 3 }} />}
      {along > 10 && along < room - 8 && (
        <span
          className={`absolute flex h-[23px] w-[23px] -translate-x-1/2 -translate-y-1/2 items-center justify-center text-[18px] font-bold ${here ? "rounded-full bg-[#f4ead0]" : ""}`}
          style={side === "left" ? { left: along - 2, top: "50%" } : { top: along - 2, left: "50%" }}
        >
          {text}
        </span>
      )}
    </>
  );
}

const Knob = ({ glyph, name, on = false, off = false, onPress }: { glyph: GlyphName; name: string; on?: boolean; off?: boolean; onPress: () => void }) => (
  <button
    type="button"
    disabled={off}
    onClick={onPress}
    className={`brass flex h-[46px] w-[46px] items-center justify-center rounded-full ${off ? "opacity-45" : ""} ${on ? "brightness-125" : ""}`}
  >
    <Said>{name}</Said>
    <Glyph name={glyph} className="h-7 w-7" />
  </button>
);

interface Seen {
  scale: number;
  /** What lies in the middle of the view. */
  at: Point;
  view: Size;
}
const putAt = (scale: number) => (p: Point) => ({ left: p.x * scale, top: -p.y * scale });
/** Where a place is in the view, px from its top left. */
const seenAt = (p: Point, { scale, at, view }: Seen) => ({ x: view.width / 2 + (p.x - at.x) * scale, y: view.height / 2 - (p.y - at.y) * scale });

/** From one side of a dock to the other, px. */
const ACROSS = 26;
/** Between a dock and its name, px. */
const CLEAR = 5;

/** A name on the chart. It moves aside a little to stay whole, and is left out where it cannot be. */
function Name({ of, size, seen, className }: { of: Chart["docks"][number]; size: number; seen: Seen; className: string }) {
  const w = of.name.length * size * 0.48 + 4;
  const { x, y } = seenAt(of, seen);
  // Beside its dock it does not slide over it, it goes to the other side.
  const from = { right: [CLEAR, -w - ACROSS], left: [-w - CLEAR, ACROSS], middle: [-w / 2] }[of.side];
  const free = from.map((start) => ({ start, move: aside({ x: x + start, y, w, h: size }, seen.view) }));
  const found = free.find(({ move }) => move && Math.abs(move.x) < 6) ?? free.find(({ move }) => move);
  if (!found?.move) return null;
  const { start, move } = found;
  const { left, top } = putAt(seen.scale)(of);
  return (
    <span
      className={`halo absolute whitespace-nowrap leading-none ${className}`}
      style={{
        left: left + move.x + (of.side === "middle" ? 0 : start < 0 ? start + w : start),
        top: top + move.y,
        fontSize: size,
        transform: `translate(${of.side === "middle" ? "-50%" : start < 0 ? "-100%" : "0"}, -50%)`,
      }}
    >
      {of.name}
    </span>
  );
}

function Sheet({ chart, step, ...seen }: { chart: Chart; step: number } & Seen) {
  const { scale } = seen;
  const put = putAt(scale);
  const cell = { x: (chart.w / chart.cols) * scale, y: (chart.h / chart.rows) * scale };
  const rays = usePicture("ui:rays");
  const [w, h] = [chart.w * scale, chart.h * scale];
  return (
    <>
      {/* The sectors go on over the open sea. */}
      <div
        className="absolute opacity-50"
        style={{
          left: -w * 1.5,
          top: -h * 1.5,
          width: w * 3,
          height: h * 3,
          backgroundImage: "linear-gradient(90deg, #7f8a66 1.5px, transparent 1.5px), linear-gradient(#7f8a66 1.5px, transparent 1.5px)",
          backgroundSize: `${cell.x}px ${cell.y}px`,
        }}
      />
      {rays && <img src={rays} alt="" draggable={false} className="absolute max-w-none" style={{ left: -w / 2, top: -h / 2, width: w, height: h }} />}
      {chart.land.map((land) => {
        const place = { ...put({ x: land.x - land.w / 2, y: land.y + land.h / 2 }), width: land.w * scale, height: land.h * scale };
        return (
          <Picture key={land.pic} name={land.pic} className="absolute max-w-none" style={place}>
            {/* Until the picture is there: where the land lies, not its shape. */}
            <span className="absolute rounded-[46%] border-2 border-dashed border-[#6d957b] bg-[#8f8470]/25" style={place} />
          </Picture>
        );
      })}
      {chart.piers.map((p, i) => (
        <i
          key={i}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[#3f2e1e] bg-[#f4ead0] ${step === LAST ? "h-2.5 w-2.5 border-2" : "h-[15px] w-[15px] border-[3.5px]"}`}
          style={put(p)}
        />
      ))}
    </>
  );
}

/** Names lie over everything else: they are there to be read. */
const Names = ({ chart, step, ...seen }: { chart: Chart; step: number } & Seen) => (
  <>
    {chart.areas.map((a) => (
      <Name key={a.name} of={a} size={step === LAST ? 18 : 27} seen={seen} className="font-display text-[#4d3822]" />
    ))}
    {namesDocks(step) && chart.docks.map((d) => <Name key={d.name} of={d} size={17} seen={seen} className="font-bold text-[#2f2114]" />)}
  </>
);

/** What the game and the player put on the chart. */
function Marked({ marks: all, close, ...seen }: { marks: Marks; close: boolean } & Seen) {
  const put = putAt(seen.scale);
  const near = <T extends Point>(list: T[]) =>
    list.filter((p) => {
      const { x, y } = seenAt(p, seen);
      return inView(x, y, seen.view);
    });
  const marks = {
    ooze: near(all.ooze),
    crosses: near(all.crosses),
    wrecks: near(all.wrecks),
    pots: near(all.pots),
    stamps: near(all.stamps),
    spots: near(all.spots),
  };
  const mid = "absolute -translate-x-1/2 -translate-y-1/2 max-w-none";
  return (
    <>
      {marks.ooze.map((p, i) => (
        <i
          key={i}
          className={`${mid} h-7 w-7 rounded-[46%_54%_60%_40%] bg-[radial-gradient(circle_at_35%_30%,#5a4a6a,#1c1424_70%)] opacity-80`}
          style={put(p)}
        />
      ))}
      {marks.crosses.map((p, i) => (
        <Picture key={i} name="ui:cross" className={`${mid} h-8 w-8`} style={put(p)}>
          <svg viewBox="0 0 20 20" className={`${mid} h-8 w-8`} style={put(p)}>
            <path d="M4 4l12 12M16 4L4 16" stroke="#c13a2e" strokeWidth="5" />
          </svg>
        </Picture>
      ))}
      {marks.wrecks.map((p, i) => (
        <Picture key={i} name="land:IronhavenMapMarker" className={`${mid} h-9 w-9`} style={put(p)} />
      ))}
      {marks.pots.map((p, i) => (
        <span
          key={i}
          className={`${mid} flex h-[26px] w-[26px] items-center justify-center rounded-full border-2 border-[#fbf0d4] text-[#fbf0d4] ${p.material ? "bg-[#6b5a48]" : "bg-[#a8452f]"}`}
          style={put(p)}
        >
          <Glyph name="pot" className="h-[17px] w-[17px]" />
        </span>
      ))}
      {marks.stamps.map((p, i) => (
        <span key={i} className={`${mid} h-[30px] w-[30px] rounded-full`} style={{ ...put(p), backgroundColor: p.color ?? "#5b452e" }}>
          <Picture name={`stamp:${p.kind}`} className="h-full w-full mix-blend-multiply">
            <i className="absolute inset-[9px] rounded-full bg-[#fbf0d4]" />
          </Picture>
        </span>
      ))}
      {marks.spots.map((p, i) => (
        <span key={i} className={`${mid} flex flex-col items-center`} style={put(p)}>
          <span className="flex h-[38px] w-[46px] items-center justify-center rounded-[50%] border-2 border-[#4f7a67] bg-[#e9dfc6]/90 text-[#4f7a67]">
            <Picture name={p.pic} className="h-7 w-10">
              <Glyph name="fish" className="h-6 w-6" />
            </Picture>
          </span>
          {close && p.name && seenAt(p, seen).y < seen.view.height - 38 && (
            <span className="halo absolute top-full whitespace-nowrap text-[15px] font-semibold leading-none text-[#33503d]">{p.name}</span>
          )}
        </span>
      ))}
    </>
  );
}
