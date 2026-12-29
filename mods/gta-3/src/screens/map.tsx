import { bearing, type Blip, distance, type Files, type Group, metres, type Player, drawn, type Spot, type Status } from "@mods/gta-de";
import { useRoute } from "@mods/gta-de/react";
import type { LinkState } from "@mods/kit";
import { SilenceNote } from "@mods/ui";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { isShop, nameOf, pickTarget, shown, stillTapped, tap, type Tapped } from "../logic/blips.ts";
import { atEdge } from "../logic/geo.ts";
import { useCity } from "../parts/art.tsx";
import { CityMap, Grid } from "../parts/city.tsx";
import { Arrow, Marker, Stars } from "../parts/marks.tsx";

/** Metres from side to side. */
const ZOOMS = [350, 550, 800, 1300, 2600];
const NONE: Blip[] = [];
const Shown = ({ at, slide, children }: { at: Spot; slide: string; children: ReactNode }) => (
  <div className="pointer-events-none absolute left-0 top-0" style={{ transform: `translate(${at.x}px, ${at.y}px)`, transition: slide }}>
    {children}
  </div>
);

interface Props {
  player: Player;
  status?: Status;
  blips?: Blip[];
  files?: Files;
  /** Collectibles the player asked to see. */
  hunted: Group[];
  /** What can't be read: hello.missing. */
  missing?: string[];
  link: LinkState;
}
export function MapScreen({ player: me, status, blips = NONE, files, hunted, missing, link }: Props) {
  const city = useCity();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>();
  const [zoom, setZoom] = useState<number>();
  const [look, setLook] = useState<Spot>();
  const [tapped, setTapped] = useState<Tapped>();
  const drag = useRef<{ from: Spot; at: Spot; moved: boolean }>(undefined);

  useEffect(() => {
    const measure = () => box.current && setSize({ w: box.current.clientWidth, h: box.current.clientHeight });
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!);
    measure();
    return () => watch.disconnect();
  }, []);

  const [before, setBefore] = useState({ me, far: false });
  if (before.me !== me) setBefore({ me, far: distance(before.me, me) > 150 });

  const level = zoom ?? (me.vehicle ? 2 : 1);
  const { w, h } = size ?? { w: 1, h: 1 };
  const scale = w / ZOOMS[level]!;
  const middle = look ?? me;
  const slide = look || before.far ? "none" : "transform 500ms linear";
  const screen = (s: Spot): Spot => ({ x: w / 2 + (s.x - middle.x) * scale, y: h / 2 - (s.y - middle.y) * scale });
  const here = screen(me);

  const mission = !!status?.mission;
  const list = shown(blips, mission);
  const kept = stillTapped(tapped, list, mission);
  if (kept !== tapped) setTapped(kept);
  const target = pickTarget(list, me, kept?.id);
  const route = useRoute(me, target);
  const colour = target?.waypoint ? "var(--waypoint)" : "#f2a81d";
  const edge = { left: 26, top: 92, right: w - 78, bottom: h - 26 };
  const place = (b: Blip) => atEdge({ x: w / 2, y: Math.max(h / 2, 96) }, screen(b), edge);
  const seen = (p: Spot) => p.x > -20 && p.y > -20 && p.x < w + 20 && p.y < h + 20;
  const goal = target && place(target);

  const down = (e: PointerEvent) => (drag.current = { from: { x: e.clientX, y: e.clientY }, at: middle, moved: false });
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [e.clientX - d.from.x, e.clientY - d.from.y];
    if (!d.moved && Math.hypot(dx, dy) < 10) return;
    if (!d.moved) box.current?.setPointerCapture(e.pointerId);
    d.moved = true;
    setLook({ x: d.at.x - dx / scale, y: d.at.y + dy / scale });
  };
  const up = () => (drag.current = undefined);

  const wanted = status?.wanted;
  const small = "cut pointer-events-auto grid h-12 w-12 place-items-center bg-ground/90 active:bg-accent disabled:opacity-40";
  const line = (d: ReactNode) => (
    <svg viewBox="0 0 28 28" className="h-7 w-7 fill-none stroke-ink stroke-[4]" aria-hidden>
      {d}
    </svg>
  );
  return (
    <div
      ref={box}
      data-clip
      className="relative min-h-0 flex-1 touch-none overflow-hidden bg-[#060c13]"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {size && (
        <div key={level} className="absolute inset-0">
          {city ? <CityMap city={city} at={middle} scale={scale} width={w} height={h} slide={slide} /> : <Grid at={middle} scale={scale} slide={slide} />}
          {(wanted ?? 0) >= 3 && <PoliceLight />}
          <div className="rain pointer-events-none absolute inset-0" />
          {hunted.flatMap((g) =>
            g.items.map(([x, y]) => {
              const at = screen({ x, y });
              return (
                seen(at) && (
                  <Shown key={`${g.kind} ${x} ${y}`} at={at} slide={slide}>
                    <Find kind={g.kind} />
                  </Shown>
                )
              );
            }),
          )}
          {goal && target && route ? (
            <Way {...drawn(me, route.points, target)} at={middle} scale={scale} slide={slide} colour={colour} />
          ) : goal ? (
            <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
              <path d={`M${here.x} ${here.y}L${goal.x} ${goal.y}`} className="stroke-ground" strokeWidth="8" />
              <path d={`M${here.x} ${here.y}L${goal.x} ${goal.y}`} style={{ stroke: colour }} strokeWidth="4" strokeDasharray="11 7" />
            </svg>
          ) : null}
          {list.map((b) => {
            const own = screen(b);
            const at = isShop(b) && b !== target ? { ...own, off: false } : place(b);
            if (!seen(at) || (isShop(b) && b !== target && at.x < 250 && at.y < 96)) return null; // never under the distance
            return (
              <Shown key={b.id} at={at} slide={slide}>
                <button
                  type="button"
                  aria-label={nameOf(b, mission)}
                  onClick={() => setTapped(tap(kept, b, mission))}
                  className="pointer-events-auto absolute -left-[22px] -top-[22px] grid h-11 w-11 place-items-center"
                >
                  {b === target && at.off ? (
                    <Arrow colour={colour} size={40} turn={bearing(middle, b)} />
                  ) : b.waypoint ? (
                    <svg viewBox="-20 -46 40 50" className="absolute bottom-[18px] h-12 w-10" aria-hidden>
                      <path d="M0 0-13-19A15 15 0 1 1 13-19Z" fill={colour} stroke="#05080c" strokeWidth="3" />
                      <circle cy="-26" r="5.5" fill="#05080c" />
                    </svg>
                  ) : (
                    <span className="h-8 w-8 drop-shadow-[2px_3px_0_#000b]">
                      <Marker blip={b} />
                    </span>
                  )}
                </button>
              </Shown>
            );
          })}
          <Shown at={here} slide={slide}>
            <span className="absolute -left-[23px] -top-[23px]">
              {me.heading === undefined ? (
                <svg width="46" height="46" viewBox="-23 -23 46 46" aria-hidden>
                  <circle r="10" fill="#fff" stroke="#05080c" strokeWidth="4" />
                </svg>
              ) : (
                <Arrow colour="#fff" size={46} turn={me.heading} />
              )}
            </span>
          </Shown>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-ground/80 to-transparent" />
      <div className="pointer-events-none absolute left-3 top-1">
        {target ? (
          <div className="flex items-center gap-2">
            <Arrow colour={colour} size={44} turn={bearing(me, target)} />
            <div className="whitespace-nowrap">
              <p className="inked text-[40px] leading-[46px]">{metres(route?.metres ?? distance(me, target))}</p>
              <p className="inked-s -mt-0.5 text-lg leading-6" style={{ color: target.waypoint ? "#ff9fcb" : "#ffd27a" }}>
                {nameOf(target, mission)}
              </p>
            </div>
          </div>
        ) : (
          <p className="inked-s pt-2 text-lg portrait:max-w-56">{missing?.includes("radar") ? "No markers: see Setup" : "Nothing marked"}</p>
        )}
        <div className="mt-1 flex flex-col items-start gap-1">
          {mission && <Tag>On a mission</Tag>}
          <SilenceNote link={link} className={TAG} />
          {!city && files && <Tag>{files.map === "failed" ? "No map: see Setup" : "Making the map"}</Tag>}
        </div>
      </div>
      <div className="pointer-events-none absolute right-2 top-2 flex flex-col items-end gap-1.5">
        <div className="min-h-9">{wanted !== undefined && <Stars count={wanted} />}</div>
        <button type="button" aria-label="Closer" className={small} disabled={level === 0} onClick={() => setZoom(level - 1)}>
          {line(<path d="M14 4V24M4 14H24" />)}
        </button>
        <button type="button" aria-label="Wider" className={small} disabled={level === ZOOMS.length - 1} onClick={() => setZoom(level + 1)}>
          {line(<path d="M4 14H24" />)}
        </button>
        {look && (
          <button type="button" aria-label="Back to you" className={`${small} !bg-accent !text-ground`} onClick={() => setLook(undefined)}>
            <Arrow colour="#fff" size={34} />
          </button>
        )}
      </div>
    </div>
  );
}

/** The way by road. It moves with the map underneath, not on its own. */
function Way({ road, off, at, scale, slide, colour }: ReturnType<typeof drawn> & { at: Spot; scale: number; slide: string; colour: string }) {
  const d = (points: readonly Spot[]) => `M${points.map((p) => `${(p.x * scale).toFixed(1)} ${(-p.y * scale).toFixed(1)}`).join("L")}`;
  const bits = off.map(d).join("");
  return (
    <svg
      width="1"
      height="1"
      className="pointer-events-none absolute left-1/2 top-1/2 overflow-visible fill-none"
      style={{ transform: `translate(${-at.x * scale}px, ${at.y * scale}px)`, transition: slide }}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-label="The way by road"
      role="img"
    >
      <path d={bits + d(road)} className="stroke-ground" strokeWidth="11" />
      <path d={bits} style={{ stroke: colour }} strokeWidth="4" strokeDasharray="4 9" />
      <path d={d(road)} style={{ stroke: colour }} strokeWidth="6" />
    </svg>
  );
}

const TAG = "cut -ml-1 bg-accent px-4 py-0.5 text-base text-ground";
const Tag = ({ children }: { children: ReactNode }) => <p className={TAG}>{children}</p>;

/** Red from one side, blue from the other: the light of police cars, cut like the shapes on the game's cover. */
function PoliceLight() {
  return (
    <div className="pointer-events-none absolute inset-0 mix-blend-screen" aria-hidden>
      <div className="police absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-[#ff2a2a80] to-transparent [clip-path:polygon(0_0,60%_0,22%_24%,100%_46%,30%_58%,70%_82%,20%_100%,0_100%)]" />
      <div className="police absolute inset-y-0 right-0 w-1/3 bg-gradient-to-l from-[#2f6bff90] to-transparent [clip-path:polygon(100%_0,55%_0,80%_30%,0_50%,72%_62%,28%_90%,75%_100%,100%_100%)]" />
    </div>
  );
}

function Find({ kind }: { kind: string }) {
  return (
    <svg width="24" height="24" viewBox="-12 -12 24 24" className="absolute -left-3 -top-3" aria-hidden>
      {kind === "packages" ? (
        <path d="M-8-6H8V7H-8ZM-8-1H8M0-6V7" fill="#f4f1e8" stroke="#05080c" strokeWidth="2.5" />
      ) : (
        <path d="M0-10 3-3 10-5 5 1 9 8 1 5-4 10-4 3-10 1-4-2-6-8Z" fill="#d8452f" stroke="#05080c" strokeWidth="2.5" />
      )}
    </svg>
  );
}
