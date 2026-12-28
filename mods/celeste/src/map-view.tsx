import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useGallery } from "./art.tsx";
import { Painter, SQUARE } from "./game/painter.ts";
import { around, centre, fit, type Point } from "./logic/view.ts";
import type { Berry } from "./logic/berries.ts";
import type { Chapter, Now } from "./protocol.ts";

const TILE = 8;
const MOVE_MS = 450;
/** Covered by the ribbon above and the strip and tabs below, CSS px. */
const ABOVE = 62;
const BELOW = 114;
const MADELINE = "#d8413f";

export interface MapViewProps {
  chapter: Chapter;
  now: Now | undefined;
  seen: ReadonlySet<string>;
  /** Draw unseen rooms too. */
  whole: boolean;
  /** The whole chapter instead of the room. */
  far: boolean;
  /** A berry to show. */
  pin?: Berry | undefined;
  dim: boolean;
}

/** The chapter as you explored it. It stands still: it moves once when the room changes, and follows your finger. */
export function MapView({ chapter, now, seen, whole, far, pin, dim }: MapViewProps) {
  const gallery = useGallery();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<Point>({ x: 0, y: 0 });
  const from = useRef<{ x: number; y: number; drag: Point } | null>(null);
  const last = useRef<{ key: string; at: Point; scale: number } | undefined>(undefined);
  const shown = useRef<{ at: Point; scale: number } | undefined>(undefined);
  /** The one move of the map, from the last room to this one. It goes on when a message arrives halfway. */
  const glide = useRef<{ from: Point; began: number } | undefined>(undefined);
  const ratio = window.devicePixelRatio || 1;

  const art = gallery.chapter?.name === chapter.map ? gallery.chapter : undefined;
  const painter = useMemo(() => {
    if (!art) return undefined;
    const p = new Painter(art, gallery);
    p.spikeSet = chapter.spikes ?? "default";
    return p;
  }, [art, gallery, chapter.spikes]);

  useEffect(() => {
    const el = canvas.current!;
    const measure = () => setSize({ w: Math.round(el.clientWidth * ratio), h: Math.round(el.clientHeight * ratio) });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ratio]);

  const focusName = pin?.room ?? now?.room;
  const mode = `${focusName}|${far}|${pin?.id ?? ""}`;
  useEffect(() => setDrag({ x: 0, y: 0 }), [mode]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !size.w) return;
    if (el.width !== size.w) el.width = size.w;
    if (el.height !== size.h) el.height = size.h;
    const to = el.getContext("2d")!;
    const visible = chapter.rooms.filter((r) => (whole && !r.n.startsWith("credits-")) || seen.has(r.n) || r.n === pin?.room);
    const room = chapter.rooms.find((r) => r.n === focusName) ?? visible[0];
    if (!room) return;

    const free = { w: size.w, h: Math.max(1, size.h - (ABOVE + BELOW) * ratio) };
    const box = far ? around(visible) : undefined;
    // Whole screen pixels per game pixel, so the pixels stay square and sharp. From afar anything goes.
    const scale = box ? fit(box, { w: free.w - 24 * ratio, h: free.h - 16 * ratio }, 1.5) : Math.max(1, Math.round((size.w * 0.62) / 320));
    const at = box
      ? { x: box.x + box.w / 2, y: box.y + box.h / 2 }
      : pin
        ? centre(room, { w: free.w / scale, h: free.h / scale }, pin, undefined)
        : centre(
            room,
            { w: free.w / scale, h: free.h / scale },
            now?.x !== undefined && now.y !== undefined ? { x: now.x, y: now.y } : undefined,
            last.current?.key === mode ? last.current.at : undefined,
          );
    const start = shown.current;
    if (last.current?.key !== mode) glide.current = start?.scale === scale ? { from: start.at, began: performance.now() } : undefined;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) glide.current = undefined;
    const going = glide.current;
    last.current = { key: mode, at, scale };

    const draw = (c: Point) => {
      shown.current = { at: c, scale };
      paint(to, size, { x: c.x - drag.x / scale, y: c.y - (drag.y - ((BELOW - ABOVE) / 2) * ratio) / scale }, scale, {
        visible,
        seen,
        painter,
        here: now?.room,
        focus: room.n,
        you: now,
        pin,
        ratio,
        accent: `#${chapter.base}`,
      });
    };
    if (!going) return draw(at);
    let frame = 0;
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - going.began) / MOVE_MS));
      const e = 1 - (1 - k) ** 3;
      draw({ x: going.from.x + (at.x - going.from.x) * e, y: going.from.y + (at.y - going.from.y) * e });
      if (k < 1) frame = requestAnimationFrame(step);
      else if (glide.current === going) glide.current = undefined;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [chapter, now, seen, whole, far, pin, size, drag, painter, mode, focusName, ratio]);

  const down = (e: PointerEvent) => {
    from.current = { x: e.clientX, y: e.clientY, drag };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const f = from.current;
    if (f) setDrag({ x: f.drag.x + (e.clientX - f.x) * ratio, y: f.drag.y + (e.clientY - f.y) * ratio });
  };
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={`Map of ${chapter.name}, ${seen.size} rooms explored`}
      className="absolute inset-0 h-full w-full touch-none transition-[filter] duration-700"
      style={{ filter: dim ? "brightness(0.78) saturate(0.9)" : undefined }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (from.current = null)}
      onPointerCancel={() => (from.current = null)}
    />
  );
}

interface Scene {
  visible: Chapter["rooms"];
  seen: ReadonlySet<string>;
  painter: Painter | undefined;
  here: string | undefined;
  focus: string;
  you: Now | undefined;
  pin: Berry | undefined;
  ratio: number;
  accent: string;
}

function paint(to: CanvasRenderingContext2D, size: { w: number; h: number }, at: Point, scale: number, s: Scene) {
  to.setTransform(1, 0, 0, 1, 0, 0);
  to.clearRect(0, 0, size.w, size.h);
  to.imageSmoothingEnabled = false;
  const X = (x: number) => Math.round((x - at.x) * scale + size.w / 2);
  const Y = (y: number) => Math.round((y - at.y) * scale + size.h / 2);
  const rooms = s.visible
    .map((r) => ({ r, x: X(r.x), y: Y(r.y), w: X(r.x + r.w) - X(r.x), h: Y(r.y + r.h) - Y(r.y) }))
    .filter((b) => b.x < size.w && b.y < size.h && b.x + b.w > 0 && b.y + b.h > 0);

  // Light first: the room you look at glows on the painting behind it.
  const lit = rooms.find((b) => b.r.n === s.focus);
  if (lit) {
    to.save();
    to.shadowColor = "rgb(255 196 120 / 0.75)";
    to.shadowBlur = 46 * s.ratio;
    to.fillStyle = "rgb(20 22 40)";
    to.fillRect(lit.x, lit.y, lit.w, lit.h);
    to.restore();
  }
  for (const b of rooms) {
    const room = s.painter?.room(b.r.n);
    if (room && s.painter && scale < 1) to.drawImage(s.painter.overview(room), b.x, b.y, b.w, b.h);
    else if (room && s.painter) {
      const first = { x: Math.max(0, Math.floor(-b.x / (SQUARE * scale))), y: Math.max(0, Math.floor(-b.y / (SQUARE * scale))) };
      for (let cy = first.y; cy * SQUARE < room.h && b.y + cy * SQUARE * scale < size.h; cy++)
        for (let cx = first.x; cx * SQUARE < room.w && b.x + cx * SQUARE * scale < size.w; cx++) {
          const square = s.painter.square(room, cx, cy);
          to.drawImage(square, b.x + cx * SQUARE * scale, b.y + cy * SQUARE * scale, square.width * scale, square.height * scale);
        }
    } else {
      to.globalAlpha = 0.55;
      to.fillStyle = s.accent;
      to.fillRect(b.x, b.y, b.w, b.h);
      to.globalAlpha = 1;
    }
    if (b !== lit) {
      to.fillStyle = s.seen.has(b.r.n) ? `rgb(10 13 34 / ${scale < 1 ? 0.12 : 0.5})` : "rgb(10 13 34 / 0.75)";
      to.fillRect(b.x, b.y, b.w, b.h);
    }
  }
  const line = Math.max(1, Math.round(s.ratio));
  to.lineWidth = line;
  for (const b of rooms) {
    if (b === lit) continue;
    to.strokeStyle = "rgb(190 208 255 / 0.22)";
    to.strokeRect(b.x + line / 2, b.y + line / 2, b.w - line, b.h - line);
  }
  if (lit) {
    // A warm fall of light from above, then the frame.
    const light = to.createLinearGradient(0, lit.y, 0, lit.y + lit.h);
    light.addColorStop(0, "rgb(255 214 150 / 0.14)");
    light.addColorStop(1, "rgb(255 214 150 / 0)");
    to.fillStyle = light;
    to.fillRect(lit.x, lit.y, lit.w, lit.h);
    to.strokeStyle = "rgb(255 226 176 / 0.95)";
    to.lineWidth = line * 2;
    to.strokeRect(lit.x, lit.y, lit.w, lit.h);
  }
  if (s.you?.x !== undefined && s.you.y !== undefined) mark(to, X(s.you.x + TILE / 2), Y(s.you.y - 6), 6 * s.ratio, MADELINE);
  if (s.pin) pinAt(to, X(s.pin.x), Y(s.pin.y), 13 * s.ratio);
}

/** Madeline: a dot in the red of her hair. */
function mark(to: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string) {
  to.save();
  to.shadowColor = "rgb(0 0 0 / 0.7)";
  to.shadowBlur = r;
  to.beginPath();
  to.arc(x, y, r + r / 3, 0, Math.PI * 2);
  to.fillStyle = "#fff";
  to.fill();
  to.restore();
  to.beginPath();
  to.arc(x, y, r, 0, Math.PI * 2);
  to.fillStyle = colour;
  to.fill();
}

function pinAt(to: CanvasRenderingContext2D, x: number, y: number, r: number) {
  to.save();
  to.strokeStyle = "#fff";
  to.lineWidth = r / 4;
  to.shadowColor = "rgb(220 40 60 / 0.95)";
  to.shadowBlur = r * 1.6;
  to.beginPath();
  to.arc(x, y, r, 0, Math.PI * 2);
  to.stroke();
  to.restore();
  mark(to, x, y, r / 3, "#e8283c");
}
