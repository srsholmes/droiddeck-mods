import { bearing, type Blip, drawn, glide, type Group, type Pose, type Route, type Spot } from "@mods/gta-de";
import { groundSheet, useAssets, type Assets } from "@mods/gta-de/react";
import { type RefObject, useEffect, useRef } from "react";
import { COLOURS, ICONS } from "../data/icons.ts";
import { kept, onScreen, placed, seen, type View } from "../logic/view.ts";
import type { City } from "./art.tsx";
import { ARROW, INK } from "./marks.tsx";
import { paint } from "./scene.ts";

/** Messages come twice a second. */
const GLIDE_MS = 500;
/** About 30 pictures a second: the game needs the rest. */
const FRAME_MS = 30;
/** The lights of the police change that often. */
const POLICE_MS = 900;

interface Props {
  /** Missing while the map is being made, or for good. */
  city: City | undefined;
  me: Pose;
  /** Looked at instead of you, after dragging. */
  look: Spot | undefined;
  /** CSS px to a metre. */
  scale: number;
  width: number;
  height: number;
  hunted: readonly Group[];
  blips: readonly Blip[];
  target: Blip | undefined;
  route: Route | undefined;
  /** Of the target. */
  colour: string;
  /** How far it is, in words. */
  far: string | undefined;
  /** Three stars or more: the lights of police cars. */
  police: boolean;
  /** Gets where each marker was painted last, by its id: a tap is meant for what is seen. */
  marks: RefObject<Map<number, Spot>>;
}

/** A way between two places, and when it began. */
interface Move {
  from: Pose;
  to: Pose;
  since: number;
}

/**
 * All that moves on the map, as one picture of the size of the screen, painted by the processor. What can be tapped is found by `marks`.
 *
 * It has to be one: on the Thor the graphics chip can hang, and the game's own picture stops, when the browser paints signs, lines or letters
 * anew at every step while a game runs. So nothing that moves here may be painted by an element of the page.
 */
export function MapPaint(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const assets = useAssets();
  const latest = useRef({ ...props, assets });
  latest.current = { ...props, assets };
  const wake = useRef(() => {});
  const move = useRef<Move>(undefined);
  move.current = onwards(move.current, { x: props.me.x, y: props.me.y, heading: props.me.heading });
  // cars and people of a mission move by themselves
  const moves = useRef(new Map<string, Move>());
  moves.current = new Map(props.blips.map((b) => [wayOf(b), onwards(moves.current.get(wayOf(b)), { x: b.x, y: b.y })]));

  useEffect(() => {
    const pen = canvas.current!.getContext("2d", { alpha: false, willReadFrequently: true })!;
    const ground = groundSheet();
    let asked = 0;
    let last = -FRAME_MS;
    let lights: ReturnType<typeof setTimeout> | undefined;
    const draw = (now: number) => {
      asked = 0;
      if (now - last < FRAME_MS) return wake.current();
      last = now;
      clearTimeout(lights);
      const time = performance.now();
      const places = latest.current.blips.map((b): Blip => ({ ...b, ...poseAt(moves.current.get(wayOf(b))!, time) }));
      put(pen, latest.current, poseAt(move.current!, time), places, ground, !calm() && Math.floor(time / POLICE_MS) % 2 === 0);
      if ([move.current!, ...moves.current.values()].some((m) => time - m.since < GLIDE_MS)) wake.current();
      else if (latest.current.police && !calm()) lights = setTimeout(wake.current, POLICE_MS - (time % POLICE_MS));
    };
    wake.current = () => void (asked ||= requestAnimationFrame(draw));
    const again = () => wake.current();
    document.fonts.addEventListener("loadingdone", again);
    return () => {
      cancelAnimationFrame(asked);
      asked = -1; // nothing draws after this
      clearTimeout(lights);
      document.fonts.removeEventListener("loadingdone", again);
    };
  }, []);
  useEffect(() => wake.current());

  // a layer of its own, or the browser would paint the words and buttons over it anew with every picture
  return <canvas ref={canvas} className="will-change-transform pointer-events-none absolute inset-0 h-full w-full" role="img" aria-label="Map" />;
}
const calm = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
/** The same marker, as long as it looks the same. */
const wayOf = (b: Blip) => `${b.id} ${b.icon} ${b.kind}`;
/** From where it is now to this place. */
function onwards(m: Move | undefined, to: Pose): Move {
  if (!m) return { from: to, to, since: -GLIDE_MS };
  if (m.to.x === to.x && m.to.y === to.y && m.to.heading === to.heading) return m;
  const now = performance.now();
  return { from: poseAt(m, now), to, since: now };
}
const poseAt = (m: Move, now: number) => glide(m.from, m.to, (now - m.since) / GLIDE_MS);

type Scene = Props & { assets: Assets };
type Pen = CanvasRenderingContext2D;

function put(g: Pen, p: Scene, pose: Pose, blips: readonly Blip[], ground: ReturnType<typeof groundSheet>, blue: boolean) {
  const { width: w, height: h, scale, colour } = p;
  const target = p.target && (blips[p.blips.indexOf(p.target)] ?? p.target);
  const dense = globalThis.devicePixelRatio || 1;
  const [wide, tall] = [Math.round(w * dense), Math.round(h * dense)];
  if (g.canvas.width !== wide || g.canvas.height !== tall) ((g.canvas.width = wide), (g.canvas.height = tall));
  const view: View = { at: p.look ?? pose, scale, width: w, height: h };
  const { city } = p;
  const texture = p.assets.picture("T_UI_PauseMenu_bg_BC");
  g.setTransform(1, 0, 0, 1, 0, 0);
  ground(g, { at: view.at, scale: scale * dense, width: wide, height: tall }, dense, [city, texture], (pen, wider) => {
    const around: View = { at: wider.at, scale, width: wider.width / dense, height: wider.height / dense };
    if (city) paint(pen, city, { ...around.at, width: around.width, height: around.height, scale }, dense, texture);
    else grid(pen, around, dense);
    pen.drawImage(rain(around.width, around.height, dense), 0, 0);
    return false;
  });
  g.setTransform(dense, 0, 0, dense, 0, 0);
  if (p.police) police(g, w, h, blue);

  for (const { kind, items } of p.hunted)
    for (const [x, y] of items) {
      const at = onScreen(view, { x, y });
      if (seen(view, at)) within(g, at, () => find(g, kind));
    }
  ((g.lineJoin = "round"), (g.lineCap = "round"));
  if (target) way(g, p, view, pose, target);
  p.marks.current.clear();
  for (const b of blips) {
    const at = placed(view, b, target);
    if (!at) continue;
    p.marks.current.set(b.id, at);
    within(g, at, () => {
      if (b === target && at.off) arrow(g, colour, bearing(view.at, b), 40 / 46);
      else if (b.waypoint) pin(g, colour);
      else marker(g, b, p.assets, dense);
    });
  }
  within(g, onScreen(view, pose), () => {
    if (pose.heading !== undefined) return arrow(g, "#fff", pose.heading);
    g.beginPath();
    g.arc(0, 0, 10, 0, 7);
    fill(g, "#fff", 4);
  });

  // darker at the top, where the words are
  const top = g.createLinearGradient(0, 0, 0, 112);
  (top.addColorStop(0, "rgb(7 11 16 / 0.8)"), top.addColorStop(1, "rgb(7 11 16 / 0)"));
  ((g.fillStyle = top), g.fillRect(0, 0, w, 112));
  if (target && p.far) {
    within(g, { x: 34, y: 38 }, () => arrow(g, colour, bearing(pose, target), 44 / 46));
    words(g, p.far, 64, 38);
  }
}

/** With its zero at this place. */
function within(g: Pen, { x, y }: Spot, how: () => void) {
  g.save();
  g.translate(x, y);
  how();
  g.restore();
}
function fill(g: Pen, colour: string, line: number, path?: Path2D) {
  ((g.fillStyle = colour), (g.strokeStyle = INK), (g.lineWidth = line));
  if (path) (g.fill(path), g.stroke(path));
  else (g.fill(), g.stroke());
}
function arrow(g: Pen, colour: string, turn: number, size = 1) {
  (g.rotate((turn * Math.PI) / 180), g.scale(size, size));
  g.lineJoin = "round";
  fill(g, colour, 3, new Path2D(ARROW));
}
function pin(g: Pen, colour: string) {
  g.scale(0.96, 0.96);
  g.lineJoin = "miter";
  fill(g, colour, 3, new Path2D("M0 0-13-19A15 15 0 1 1 13-19Z"));
  ((g.fillStyle = INK), g.beginPath(), g.arc(0, -26, 5.5, 0, 7), g.fill());
}
/** A marker of the game: its own picture, else a shape for each kind, so colour is never the only difference. */
function marker(g: Pen, blip: Blip, assets: Assets, dense: number) {
  const icon = ICONS[blip.icon];
  const picture = icon && assets.picture(`T_radar_${icon.file}_BC`);
  ((g.shadowColor = "#000b"), (g.shadowOffsetX = 2 * dense), (g.shadowOffsetY = 3 * dense));
  if (picture) {
    const fit = 32 / Math.max(picture.width, picture.height);
    return g.drawImage(picture, (-picture.width * fit) / 2, (-picture.height * fit) / 2, picture.width * fit, picture.height * fit);
  }
  if (icon && !icon.shop) {
    ((g.font = `700 24px ${fontOf(g)}`), (g.textAlign = "center"));
    return inked(g, icon.name[0]!, 0, 8, "#ffe9a8", 2.5);
  }
  // one shape under the other, so that the line over the colour has no shadow of its own
  const shape = new Path2D();
  if (blip.kind === 1) shape.addPath(new Path2D("M0-9 9 0 0 9-9 0Z"));
  else if (blip.kind === 2) shape.arc(0, 0, 7, 0, 7);
  else shape.rect(-7, -7, 14, 14);
  g.scale(32 / 24, 32 / 24);
  ((g.strokeStyle = INK), (g.lineWidth = 3), g.stroke(shape));
  g.shadowColor = "#0000";
  fill(g, blip.kind !== 1 && blip.kind !== 2 && icon ? "#7fb7e8" : (COLOURS[blip.colour] ?? "#f4f1e8"), 3, shape);
}
function find(g: Pen, kind: string) {
  ((g.lineJoin = "miter"), (g.lineCap = "butt"));
  if (kind === "packages") fill(g, "#f4f1e8", 2.5, new Path2D("M-8-6H8V7H-8ZM-8-1H8M0-6V7"));
  else fill(g, "#d8452f", 2.5, new Path2D("M0-10 3-3 10-5 5 1 9 8 1 5-4 10-4 3-10 1-4-2-6-8Z"));
}

/** To the target: by road where it is known, else straight. */
function way(g: Pen, { route, me, colour }: Scene, view: View, pose: Pose, target: Blip) {
  const line = (points: readonly Spot[], ink: string, width: number, dash: number[] = []) => {
    g.beginPath();
    points.forEach((s, i) => g[i ? "lineTo" : "moveTo"](s.x, s.y));
    (g.setLineDash(dash), (g.strokeStyle = ink), (g.lineWidth = width), g.stroke(), g.setLineDash([]));
  };
  if (!route) {
    const straight = [onScreen(view, pose), kept(view, target)];
    g.lineCap = "butt";
    (line(straight, "rgb(7 11 16)", 8), line(straight, colour, 4, [11, 7]));
    g.lineCap = "round";
    return;
  }
  const { road, off } = drawn(me, route.points, target, pose);
  const on = (points: readonly Spot[]) => points.map((s) => onScreen(view, s));
  for (const bit of [...off, road]) line(on(bit), "rgb(7 11 16)", 11);
  for (const bit of off) line(on(bit), colour, 4, [4, 9]);
  line(on(road), colour, 6);
}

const fontOf = (g: Pen) => getComputedStyle(g.canvas).fontFamily;
/** Letters with an ink outline, like the page's own. */
function inked(g: Pen, text: string, x: number, y: number, colour: string, outline: number) {
  ((g.lineJoin = "round"), (g.strokeStyle = "rgb(7 11 16)"), (g.lineWidth = 2 * outline));
  g.strokeText(text, x, y);
  g.shadowColor = "#0000";
  ((g.fillStyle = colour), g.fillText(text, x, y));
}
function words(g: Pen, text: string, x: number, y: number) {
  ((g.font = `40px ${fontOf(g)}`), (g.textAlign = "left"));
  ((g.fillStyle = "rgb(0 0 0 / 0.6)"), g.fillText(text, x + 4, y + 5));
  inked(g, text, x, y, "rgb(244 241 232)", 2.5);
}

/** While there is no map: a street grid, so that movement can still be seen. */
function grid(g: Pen, view: View, dense: number) {
  const { width: w, height: h, scale } = view;
  g.save();
  g.scale(dense, dense);
  ((g.fillStyle = "#060c13"), g.fillRect(0, 0, w, h));
  ((g.fillStyle = "rgb(18 32 44 / 0.6)"), g.fillRect(0, 0, w, h));
  g.fillStyle = "#7d93a640";
  const step = 100 * scale;
  const zero = onScreen(view, { x: 0, y: 0 });
  for (let x = ((zero.x % step) + step) % step; x < w; x += step) g.fillRect(x, 0, 2, h);
  for (let y = ((zero.y % step) + step) % step; y < h; y += step) g.fillRect(0, y, w, 2);
  g.restore();
}

const sheet = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const penOf = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;

let drops: HTMLCanvasElement | undefined;
/** Rain in gusts over all of it, painted once. */
function rain(w: number, h: number, dense: number): HTMLCanvasElement {
  const [wide, high] = [Math.round(w * dense), Math.round(h * dense)];
  if (drops?.width === wide && drops.height === high) return drops;
  drops = sheet(wide, high);
  const g = penOf(drops);
  g.scale(dense, dense);
  const far = Math.hypot(w, h);
  const turned = (degrees: number, how: () => void) => (g.save(), g.rotate((degrees * Math.PI) / 180), how(), g.restore());
  turned(14, () => {
    for (let x = 0; x < 2 * far; x += 131)
      for (const [at, colour] of [[46, "#bcd6e614"], [83, "#bcd6e61f"]] as const) ((g.fillStyle = colour), g.fillRect(x + at, -far, 1, 3 * far)); // prettier-ignore
  });
  g.globalCompositeOperation = "destination-in";
  // dry between two gusts
  const gusts = g.createLinearGradient(0, h, far * Math.sin((14 * Math.PI) / 180), h - far * Math.cos((14 * Math.PI) / 180));
  for (let y = 0; y < far; y += 150)
    for (const [at, wet] of [[0, 1], [60, 1], [90, 0], [149.9, 0]] as const) if (y + at <= far) gusts.addColorStop((y + at) / far, `rgb(0 0 0 / ${wet})`); // prettier-ignore
  ((g.fillStyle = gusts), g.fillRect(0, 0, w, h));
  return drops;
}

/** Red from one side, blue from the other: the light of police cars, cut like the shapes on the game's cover. */
function police(g: Pen, w: number, h: number, blue: boolean) {
  const third = w / 3;
  const light = (from: number, colour: string, strong: boolean, shape: readonly (readonly [number, number])[]) => {
    const fade = g.createLinearGradient(from, 0, w / 2 + Math.sign(from - w / 2) * (w / 2 - third), 0);
    (fade.addColorStop(0, `rgb(${colour} / ${strong ? 0.44 : 0.22})`), fade.addColorStop(1, `rgb(${colour} / 0)`));
    g.beginPath();
    for (const [x, y] of shape) g.lineTo(from ? w - third + (x / 100) * third : (x / 100) * third, (y / 100) * h);
    ((g.fillStyle = fade), g.fill());
  };
  g.globalCompositeOperation = "screen";
  light(0, "255 42 42", !blue, [[0, 0], [60, 0], [22, 24], [100, 46], [30, 58], [70, 82], [20, 100], [0, 100]]); // prettier-ignore
  light(w, "47 107 255", blue, [[100, 0], [55, 0], [80, 30], [0, 50], [72, 62], [28, 90], [75, 100], [100, 100]]); // prettier-ignore
  g.globalCompositeOperation = "source-over";
}
