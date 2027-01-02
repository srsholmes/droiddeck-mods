import { useEffect, useRef } from "react";
import { glide, type Pose, type Spot } from "../logic/geo.ts";
import { drawn as parts } from "../logic/route.ts";
import { edgeOf, levelFor, tileBox, tilesIn, toScreen, toWorld, type Tile, type View } from "../logic/tiles.ts";
import { useAssets } from "./assets.tsx";
import { paintTile, type MapStyle } from "./map-paint.ts";
import { groundSheet } from "./sheet.ts";

export interface MapLabel extends Spot {
  text: string;
}
/** A place drawn on the map: one of the game's own icons, or a plain dot in a colour. */
export interface Marker extends Spot {
  icon?: string;
  colour: string;
  /** Written on the dot when there is no icon. */
  letter?: string;
  small?: boolean;
}
export interface Sketch {
  /** Rough outlines, for when the game's map can't be read. */
  land: { colour: string; points: [number, number][] }[];
  roads: [number, number][][];
}
export interface MapViewProps {
  style: MapStyle;
  /** Half the width of the world in metres. */
  world: number;
  me?: Pose;
  blips: readonly Marker[];
  finds: readonly Marker[];
  target?: Spot & { colour: string };
  /** The way there by road, from beside you to beside the target. Without it the line is straight. */
  route?: readonly Spot[];
  labels: readonly MapLabel[];
  sketch: Sketch;
  /** CSS pixels to a metre. */
  zoom: number;
  /** Looked at instead of you, after dragging. */
  look?: Spot;
  onLook: (at: Spot) => void;
  /** Kept free of the target's arrow, in CSS pixels. */
  inset: { top: number; right: number; bottom: number; left: number };
}

/** Tiles kept: those of the sheet at two zooms. */
const KEEP = 150;
/** Messages come twice a second; the glide takes a little longer, so it never stands still between two. */
const GLIDE_MS = 600;
/** About 30 pictures a second: the game needs the rest. */
const FRAME_MS = 25;

/** The live map. Draws only when something moved, and at most two new tiles a frame. */
export function MapView(props: MapViewProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const assets = useAssets();
  const latest = useRef({ ...props, assets });
  latest.current = { ...props, assets };
  const wake = useRef(() => {});
  const { me } = props;
  const move = useRef<{ from?: Pose; to?: Pose; since: number }>({ since: 0 });

  if (me && (me.x !== move.current.to?.x || me.y !== move.current.to?.y || me.heading !== move.current.to?.heading)) {
    const now = performance.now();
    const m = move.current;
    move.current = { from: m.from && m.to ? glide(m.from, m.to, (now - m.since) / GLIDE_MS) : me, to: me, since: now };
  }

  useEffect(() => {
    const el = canvas.current!;
    // painted by the processor: on the Thor the graphics chip can hang when the browser draws much while a game runs
    const g = el.getContext("2d", { alpha: false, willReadFrequently: true })!;
    const sheet = groundSheet();
    const tiles = new Map<string, HTMLCanvasElement>();
    let asked = 0;
    let shown: View | undefined;
    let source: unknown;
    let drawn = 0;
    const draw = () => {
      asked = 0;
      const now = performance.now();
      if (now - drawn < FRAME_MS) return wake.current();
      drawn = now;
      const p = latest.current;
      const dpr = window.devicePixelRatio || 1;
      const [w, h] = [Math.round(el.clientWidth * dpr), Math.round(el.clientHeight * dpr)];
      if (!w || !h) return;
      if (el.width !== w || el.height !== h) ((el.width = w), (el.height = h));
      const part = (now - move.current.since) / GLIDE_MS;
      const { from, to } = move.current;
      const pose = p.me && from && to ? glide(from, to, part) : undefined;
      const view: View = { at: p.look ?? pose ?? shown?.at ?? { x: 0, y: 0 }, scale: p.zoom * dpr, width: w, height: h };
      shown = view;
      if (source !== p.assets.map) (tiles.clear(), (source = p.assets.map));
      const missing = sheet(g, view, dpr, [p.assets.map, p.sketch], (pen, wider, again) => {
        if (again) return ground(pen, wider, p, tiles, true);
        pen.fillStyle = p.style.water;
        pen.fillRect(0, 0, wider.width, wider.height);
        if (p.assets.map) return ground(pen, wider, p, tiles, false);
        sketch(pen, wider, p.sketch, p.style, dpr);
        return false;
      });
      overlay(g, view, p, pose, dpr);
      if (missing || (pose && part < 1)) wake.current();
    };
    wake.current = () => void (asked ||= requestAnimationFrame(draw));
    const size = new ResizeObserver(() => wake.current());
    size.observe(el);
    document.fonts.addEventListener("loadingdone", wake.current);

    let drag: { x: number; y: number; at: Spot; id: number; moved: boolean } | undefined;
    const down = (e: PointerEvent) => {
      if (shown) drag = { x: e.clientX, y: e.clientY, at: shown.at, id: e.pointerId, moved: false };
      el.setPointerCapture(e.pointerId);
    };
    const moveTo = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
      if (!drag.moved && Math.hypot(dx, dy) < 8) return; // a tap, not a drag
      drag.moved = true;
      const { zoom, world, onLook } = latest.current;
      const inside = (n: number) => Math.max(-world, Math.min(world, n));
      onLook({ x: inside(drag.at.x - dx / zoom), y: inside(drag.at.y + dy / zoom) });
    };
    const up = () => void (drag = undefined);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", moveTo);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(asked);
      asked = -1; // nothing draws after this
      size.disconnect();
      document.fonts.removeEventListener("loadingdone", wake.current);
      for (const [type, fn] of [
        ["pointerdown", down],
        ["pointermove", moveTo],
        ["pointerup", up],
        ["pointercancel", up],
      ] as const)
        el.removeEventListener(type, fn as EventListener);
    };
  }, []);
  useEffect(() => wake.current());

  // a layer of its own, or the browser would paint the words and buttons over it anew with every picture
  return <canvas ref={canvas} aria-label="Map" role="img" className="will-change-transform absolute inset-0 h-full w-full touch-none" />;
}

/** The game's map from finished tiles, `again`: only those that were missing. True when some are still to come. */
function ground(
  g: CanvasRenderingContext2D,
  view: View,
  p: MapViewProps & { assets: ReturnType<typeof useAssets> },
  tiles: Map<string, HTMLCanvasElement>,
  again: boolean,
): boolean {
  const key = (t: Tile) => `${t.level}/${t.i}/${t.j}`;
  const put = (t: Tile, c: HTMLCanvasElement) => {
    const [x0, , x1, y1] = tileBox(t);
    const a = toScreen(view, { x: x0, y: y1 });
    const size = Math.ceil((x1 - x0) * view.scale) + 1;
    g.drawImage(c, Math.floor(a.x), Math.floor(a.y), size, size);
  };
  const level = levelFor(view.scale);
  const wanted = tilesIn(view, p.world + 200, level);
  let fresh = 2;
  let missing = false;
  // coarser tiles that happen to be there fill the gaps
  if (!again && wanted.some((t) => !tiles.has(key(t))))
    for (let l = 0; l < level; l++) for (const t of tilesIn(view, p.world + 200, l)) if (tiles.has(key(t))) put(t, tiles.get(key(t))!);
  for (const t of wanted) {
    let c = tiles.get(key(t));
    if (c && again) continue;
    if (!c && fresh-- > 0) c = paintTile(p.assets.map!, p.style, t);
    if (!c) {
      missing = true;
      continue;
    }
    tiles.delete(key(t)); // the last used are at the end
    tiles.set(key(t), c);
    put(t, c);
  }
  for (const k of tiles.keys()) {
    if (tiles.size <= Math.max(KEEP, wanted.length)) break;
    tiles.delete(k);
  }
  return missing;
}

function sketch(g: CanvasRenderingContext2D, view: View, { land, roads }: Sketch, style: MapStyle, dpr: number) {
  const line = (points: [number, number][]) => {
    g.beginPath();
    points.forEach(([x, y], i) => {
      const s = toScreen(view, { x, y });
      if (i) g.lineTo(s.x, s.y);
      else g.moveTo(s.x, s.y);
    });
  };
  g.lineJoin = g.lineCap = "round";
  for (const [colour, width] of [
    [style.shore, 22],
    [style.ink, 5],
  ] as const)
    for (const { points } of land) (line(points), g.closePath(), (g.strokeStyle = colour), (g.lineWidth = width * dpr), g.stroke());
  for (const { points, colour } of land) (line(points), g.closePath(), (g.fillStyle = colour), g.fill());
  for (const [colour, wide] of [
    [style.ink, 26],
    [style.shade, 18],
  ] as const)
    for (const r of roads) (line(r), (g.strokeStyle = colour), (g.lineWidth = Math.max(1.5, wide * view.scale)), g.stroke());
  // lines every 250 m, so that moving shows
  const [first, last] = [toWorld(view, { x: 0, y: view.height }), toWorld(view, { x: view.width, y: 0 })];
  g.beginPath();
  if (view.scale > 0.15 * dpr) {
    for (let x = Math.ceil(first.x / 250) * 250; x < last.x; x += 250)
      (g.moveTo(toScreen(view, { x, y: 0 }).x, 0), g.lineTo(toScreen(view, { x, y: 0 }).x, view.height));
    for (let y = Math.ceil(first.y / 250) * 250; y < last.y; y += 250)
      (g.moveTo(0, toScreen(view, { x: 0, y }).y), g.lineTo(view.width, toScreen(view, { x: 0, y }).y));
  }
  g.globalAlpha = 0.3;
  g.strokeStyle = style.shade;
  g.lineWidth = dpr;
  g.stroke();
  g.globalAlpha = 1;
}

function overlay(g: CanvasRenderingContext2D, view: View, p: MapViewProps & { assets: ReturnType<typeof useAssets> }, pose: Pose | undefined, dpr: number) {
  const { ink } = p.style;
  const paper = "#fffdf0";
  const inside = (s: Spot, by = 30) => s.x > -by && s.y > -by && s.x < view.width + by && s.y < view.height + by;

  if (p.zoom < 0.32)
    for (const l of p.labels) {
      const s = toScreen(view, l);
      g.font = `${Math.round(19 * dpr)}px "GTA Title", "GTA Title Stand-in", serif`;
      g.textAlign = "center";
      g.lineJoin = "round";
      g.lineWidth = 5 * dpr;
      g.strokeStyle = paper;
      g.strokeText(l.text, s.x, s.y);
      g.fillStyle = ink;
      g.fillText(l.text, s.x, s.y);
    }

  const mine = pose && toScreen(view, pose);
  if (p.target && mine) {
    const colour = p.target.colour;
    const line = (points: readonly Spot[], dash: number[], outer: number, inner: number) => {
      g.beginPath();
      points.forEach((s, i) => (i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y)));
      g.setLineDash(dash);
      ((g.strokeStyle = ink), (g.lineWidth = outer * dpr), g.stroke());
      ((g.strokeStyle = colour), (g.lineWidth = inner * dpr), g.stroke());
      g.setLineDash([]);
    };
    const t = toScreen(view, p.target);
    const dots = [2 * dpr, 11 * dpr];
    g.lineCap = g.lineJoin = "round";
    if (p.route?.length) {
      const { road, off } = parts(p.me ?? pose, p.route, p.target, pose);
      const seen = (points: Spot[]) => points.map((s) => toScreen(view, s));
      for (const bit of off) line(seen(bit), dots, 9, 5);
      line(seen(road), [], 12, 7);
    } else line([mine, t], dots, 9, 5);
  }
  for (const m of [...p.finds, ...p.blips]) {
    const s = toScreen(view, m);
    if (!inside(s)) continue;
    const icon = m.icon ? p.assets.picture(m.icon) : undefined;
    const r = (m.small ? 7 : icon ? 13 : 9) * dpr;
    if (icon) {
      g.drawImage(icon, s.x - r, s.y - r, 2 * r, 2 * r);
      continue;
    }
    g.beginPath();
    if (m.small) (g.moveTo(s.x, s.y - r), g.lineTo(s.x + r, s.y), g.lineTo(s.x, s.y + r), g.lineTo(s.x - r, s.y), g.closePath());
    else g.arc(s.x, s.y, r, 0, 7);
    g.fillStyle = m.colour;
    g.fill();
    g.lineWidth = 2.5 * dpr;
    g.strokeStyle = ink;
    g.stroke();
    if (m.letter) {
      g.font = `700 ${13 * dpr}px sans-serif`;
      g.textAlign = "center";
      g.fillStyle = ink;
      g.fillText(m.letter, s.x, s.y + 4.6 * dpr);
    }
  }
  if (p.target) {
    const s = toScreen(view, p.target);
    const inset = { top: p.inset.top * dpr, right: p.inset.right * dpr, bottom: p.inset.bottom * dpr, left: p.inset.left * dpr };
    const edge = edgeOf(view, s, inset);
    if (edge) arrow(g, edge.x, edge.y, edge.angle + Math.PI / 2, 15 * dpr, p.target.colour, ink, dpr);
    else {
      g.beginPath();
      g.arc(s.x, s.y, 19 * dpr, 0, 7);
      for (const [colour, width] of [
        [ink, 7],
        [p.target.colour, 4],
      ] as const)
        ((g.strokeStyle = colour), (g.lineWidth = width * dpr), g.stroke());
    }
  }
  if (pose && mine && inside(mine)) {
    if (pose.heading === undefined) {
      g.beginPath();
      g.arc(mine.x, mine.y, 10 * dpr, 0, 7);
      g.fillStyle = paper;
      g.fill();
      g.lineWidth = 3.5 * dpr;
      g.strokeStyle = ink;
      g.stroke();
    } else arrow(g, mine.x, mine.y, (pose.heading * Math.PI) / 180, 20 * dpr, paper, ink, dpr);
  }
}

/** An arrow head that points up at angle 0. */
function arrow(g: CanvasRenderingContext2D, x: number, y: number, angle: number, r: number, fill: string, ink: string, dpr: number) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  g.moveTo(0, -r);
  g.lineTo(r * 0.78, r * 0.85);
  g.lineTo(0, r * 0.42);
  g.lineTo(-r * 0.78, r * 0.85);
  g.closePath();
  g.lineJoin = "round";
  g.lineWidth = 7 * dpr;
  g.strokeStyle = ink;
  g.stroke();
  g.fillStyle = fill;
  g.fill();
  g.restore();
}
