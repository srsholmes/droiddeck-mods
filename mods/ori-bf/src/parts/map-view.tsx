import { useSize } from "@mods/ui";
import { type PointerEvent, type RefObject, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { Art } from "../art/use-art.ts";
import { type Camera, drag, fit, fitNearest, glide, hold, type Size, toScreen, WALKING, zoom } from "../logic/camera.ts";
import { boxAround, type Shape } from "../logic/geometry.ts";
import { Icon } from "./icon.tsx";
import { drawPins, drawRooms, type Pins, type Point, type Rooms } from "./map-canvas.ts";

/** What lies over the map at each edge, so that nothing important is put under it. */
const LYING = { top: 48, right: 84, bottom: 128, left: 30 };
const STANDING = { top: 48, right: 30, bottom: 185, left: 30 };
const edgeOf = (size: Size) => (size.height > size.width ? STANDING : LYING);

export interface MapControls {
  follow(): void;
}

interface Props {
  art: Art;
  /** Where Ori is, or was last. */
  area: string;
  /** All areas the player has on the map. */
  pictures: Rooms[];
  /** The uncovered rooms of this area. */
  uncovered: Shape[];
  ori: Point | undefined;
  pins: Pins;
  dim: boolean;
  controls: RefObject<MapControls | null>;
  /** Tells whether the view stays with Ori. */
  onFollow(following: boolean): void;
}

export function MapView({ art, area, pictures, uncovered, ori, pins, dim, controls, onFollow }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const roomSheet = useRef<HTMLCanvasElement>(null);
  const iconSheet = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>(undefined);
  const size = useSize(root);
  /** Where the player has moved the map to; undefined while it follows Ori. */
  const [own, setOwn] = useState<Camera>();
  const [scratch] = useState(() => document.createElement("canvas"));
  const home = useMemo(() => boxAround(uncovered), [uncovered]);
  const { icons, chosen } = pins;
  /** The map can be dragged over everything that is on it, also places beyond the rooms. */
  const world = useMemo(
    () => boxAround([...pictures.map(({ box }) => [box.left, box.bottom, box.right, box.top]), ...icons.map(({ icon }) => [icon.x, icon.y])]),
    [pictures, icons],
  );

  useEffect(() => setOwn(undefined), [area, chosen]);
  useEffect(() => onFollow(!own), [own, onFollow]);
  useImperativeHandle(controls, () => ({ follow: () => setOwn(undefined) }), []);

  const lit = icons.filter((i) => i.lit).map(({ icon }) => [icon.x, icon.y]);
  const wide = chosen && lit.length > 0 ? JSON.stringify(lit) : "";
  const target = useMemo((): Camera | undefined => {
    if (!size) return undefined;
    if (own) return own;
    if (wide) {
      const places: number[][] = JSON.parse(wide);
      if (ori) return fitNearest(places, ori, size, edgeOf(size));
      const box = boxAround(places)!;
      return fit({ left: box.left - 15, right: box.right + 15, bottom: box.bottom - 15, top: box.top + 15 }, size, edgeOf(size));
    }
    if (ori) return { x: ori.x, y: ori.y - 12 / WALKING, scale: WALKING };
    return home && fit(home, size, edgeOf(size));
  }, [size, own, wide, ori?.x, ori?.y, home]);

  useEffect(() => {
    if (!size || !target) return;
    const ratio = window.devicePixelRatio;
    for (const sheet of [roomSheet.current!, iconSheet.current!]) {
      const [width, height] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
      if (sheet.width !== width || sheet.height !== height) Object.assign(sheet, { width, height });
    }
    let frame = 0;
    let before = 0;
    const step = (now: number) => {
      const from = camera.current;
      // A jump to another area is not a journey. A finger wants the map at once.
      const far = !from || Math.hypot(from.x - target.x, from.y - target.y) * target.scale > 4000;
      const at = far || own ? target : glide(from, target, before ? Math.min(64, now - before) : 16);
      before = now;
      camera.current = at;
      drawRooms(roomSheet.current!, scratch, pictures, at, size, ratio);
      drawPins(iconSheet.current!, pins, at, size, ratio, art);
      if (ori && marker.current) {
        const place = toScreen(at, size, ori.x, ori.y);
        marker.current.style.transform = `translate(${place.x}px, ${place.y}px)`;
      }
      if (at !== target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [size, target, own, pictures, pins, scratch, art, ori]);

  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const touch = useCallback(
    (e: PointerEvent) => {
      const held = fingers.current;
      const last = held.get(e.pointerId);
      if (!last || !size || !camera.current) return;
      const box = root.current!.getBoundingClientRect();
      const now = { x: e.clientX - box.left, y: e.clientY - box.top };
      const other = [...held].find(([id]) => id !== e.pointerId)?.[1];
      if (!other && !own && Math.hypot(now.x - last.x, now.y - last.y) < 6) return; // a tap that shook a little
      held.set(e.pointerId, now);
      let next = drag(camera.current, (now.x - last.x) / held.size, (now.y - last.y) / held.size);
      if (other) {
        const factor = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(last.x - other.x, last.y - other.y));
        next = zoom(next, size, factor, { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 });
      }
      next = world ? hold(next, world) : next;
      camera.current = next;
      setOwn(next);
    },
    [size, own, world],
  );
  const release = (e: PointerEvent) => void fingers.current.delete(e.pointerId);

  return (
    <div
      ref={root}
      data-clip
      className={`absolute inset-0 overflow-hidden transition-opacity duration-500 ${dim ? "opacity-40" : ""}`}
      onPointerDown={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        fingers.current.set(e.pointerId, { x: e.clientX - box.left, y: e.clientY - box.top });
      }}
      onPointerMove={touch}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <canvas ref={roomSheet} className="rooms absolute inset-0 h-full w-full" />
      <canvas ref={iconSheet} className="absolute inset-0 h-full w-full" />
      {ori && (
        <div ref={marker} className="marker">
          <Icon art={art} texture="worldMapPlayerMarker" glyph="ori" loose className="relative h-[44px] w-[44px]" />
        </div>
      )}
    </div>
  );
}
