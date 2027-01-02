import { type Blip, distance, type Files, type Group, metres, type Player, type Spot, type Status } from "@mods/gta-de";
import { useRoute } from "@mods/gta-de/react";
import type { LinkState } from "@mods/kit";
import { SilenceNote } from "@mods/ui";
import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { nameOf, pickTarget, shown, stillTapped, tap, type Tapped } from "../logic/blips.ts";
import { nearest, placed, type View } from "../logic/view.ts";
import { useCity } from "../parts/art.tsx";
import { MapPaint } from "../parts/map-paint.tsx";
import { Arrow, Stars } from "../parts/marks.tsx";

/** Metres from side to side. */
const ZOOMS = [350, 550, 800, 1300, 2600];
const NONE: Blip[] = [];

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
  const marks = useRef(new Map<number, Spot>());
  const drag = useRef<{ from: Spot; at: Spot; moved: boolean }>(undefined);

  useEffect(() => {
    const measure = () => box.current && setSize({ w: box.current.clientWidth, h: box.current.clientHeight });
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!);
    measure();
    return () => watch.disconnect();
  }, []);

  const level = zoom ?? (me.vehicle ? 2 : 1);
  const { w, h } = size ?? { w: 1, h: 1 };
  const scale = w / ZOOMS[level]!;
  const middle = look ?? me;
  const view: View = { at: middle, scale, width: w, height: h };

  const mission = !!status?.mission;
  const list = shown(blips, mission);
  const picked = stillTapped(tapped, list, mission);
  if (picked !== tapped) setTapped(picked);
  const target = pickTarget(list, me, picked?.id);
  const route = useRoute(me, target);
  const colour = target?.waypoint ? "#e8489b" : "#f2a81d";
  const far = target && metres(route?.metres ?? distance(me, target));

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
  /** Markers glide in the picture, so a tap is for the one that was painted there, not for the buttons. */
  const lift = (e: PointerEvent) => {
    const still = drag.current && !drag.current.moved && !(e.target as Element).closest("button");
    up();
    const { left, top } = box.current!.getBoundingClientRect();
    const id = still ? nearest({ x: e.clientX - left, y: e.clientY - top }, marks.current) : undefined;
    const b = list.find((l) => l.id === id);
    if (b) setTapped(tap(picked, b, mission));
  };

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
      onPointerUp={lift}
      onPointerCancel={up}
    >
      {size && (
        <>
          <MapPaint
            {...{ city, me, look, scale, hunted, target, route, colour, marks }}
            width={w}
            height={h}
            blips={list}
            far={far}
            police={(wanted ?? 0) >= 3}
          />
          {/* for screen readers and keys; fingers see `lift` */}
          {list.map((b) => {
            const at = placed(view, b, target);
            return (
              at && (
                <button
                  key={b.id}
                  type="button"
                  aria-label={nameOf(b, mission)}
                  onClick={() => setTapped(tap(picked, b, mission))}
                  className="pointer-events-none absolute -ml-[22px] -mt-[22px] h-11 w-11"
                  style={{ left: at.x, top: at.y }}
                />
              )
            );
          })}
        </>
      )}

      <div className="pointer-events-none absolute left-3 top-1">
        {target ? (
          // the arrow and the distance are in the picture of the map
          <div className="ml-[52px] whitespace-nowrap pt-[46px]" role="img" aria-label={`${far} to ${nameOf(target, mission)}`}>
            <p className="inked-s -mt-0.5 text-lg leading-6" style={{ color: target.waypoint ? "#ff9fcb" : "#ffd27a" }}>
              {nameOf(target, mission)}
            </p>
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

const TAG = "cut -ml-1 bg-accent px-4 py-0.5 text-base text-ground";
const Tag = ({ children }: { children: ReactNode }) => <p className={TAG}>{children}</p>;
