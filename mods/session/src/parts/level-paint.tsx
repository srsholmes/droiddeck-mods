import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Level, Mark } from "../logic/level.ts";
import { grain, isTall, paint, paintTall, type Frame, type Pen } from "../logic/paint.ts";
import type { Box, Spot3 } from "../logic/place.ts";
import { coverAt, TILE, tilesOf, type Size, type Tile, type View } from "../logic/view.ts";
import { AIR, FOOT, pieces, type Trail } from "../logic/way.ts";
import { arrow, ready, stamp, you as board, type Stamp } from "./stamps.ts";

type Point = Trail["points"][number];

/** Tiles that are kept: about two screens of them. */
const TILES_MOST = 32;
/** So long may be painted in one frame, ms: one tile takes more, and then it is one. */
const FRAME_MS = 6;
/** The picture is not painted more often than that, ms. */
const PAINT_MS = 33;
/** Real pixels of the whole level, which lies under the tiles. */
const WHOLE = 1000;
/** Around the skater one sees through houses and trees that far, in metres and at least in px. */
const AROUND = 7;
const AROUND_PX = 54;

let specks: HTMLCanvasElement | undefined;
function grained(): HTMLCanvasElement {
  if (specks) return specks;
  specks = document.createElement("canvas");
  specks.width = specks.height = 128;
  specks.getContext("2d")?.putImageData(new ImageData(grain(), 128, 128), 0, 0);
  return specks;
}
const penOf = (canvas: HTMLCanvasElement) => canvas.getContext("2d", { willReadFrequently: true });
const sheet = () => document.createElement("canvas");
function draw(canvas: HTMLCanvasElement, f: Frame, how: (pen: Pen) => void, rough: boolean) {
  ((canvas.width = f.width), (canvas.height = f.height));
  const pen = penOf(canvas);
  if (!pen) return;
  how(pen);
  const pattern = rough && pen.createPattern(grained(), "repeat");
  if (!pattern) return;
  pen.fillStyle = pattern;
  pen.fillRect(0, 0, f.width, f.height);
}

interface Laid extends Tile {
  metres: number;
  low: HTMLCanvasElement;
  /** Houses and trees. Missing where there are none. */
  tall?: HTMLCanvasElement;
}

interface Props {
  /** Missing until it was read once. */
  level: Level | undefined;
  box: Box | undefined;
  view: View;
  size: Size;
  you: Spot3 | undefined;
  /** Rails and ledges that are shown. */
  edges: readonly Mark[];
  trail: readonly Point[] | undefined;
  /** To where the mission goes on. */
  lead: Spot3 | undefined;
  gaps: readonly { at: Spot3; to: Spot3; open: boolean }[];
  /** Signs, spots and pins, the last on top. */
  stamps: readonly Stamp[];
  /** Where you are going, degrees. */
  dir: number | undefined;
  /** Points at a mission off the screen: from the middle of the screen, px. */
  away: { x: number; y: number; turn: number; text: string } | undefined;
  /** What is seen is old. */
  dim: boolean;
}
/**
 * All that moves on the map, as one picture of the size of the screen, painted by the processor. What can be tapped has an empty button over it.
 *
 * It has to be one: on the Thor the graphics chip hung, and the game's own picture stopped, while the browser painted signs, lines or letters
 * anew at every step. A single arrow with its distance was enough. So nothing that moves here may be painted by an element of the page.
 *
 * The level is painted in tiles that are kept, a few in each frame. Until then the whole level, painted once, shows through.
 */
export const LevelPaint = memo(function LevelPaint(props: Props) {
  const { level, box, view, size } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const high = useRef<HTMLCanvasElement>(undefined);
  const whole = useRef<{ low: HTMLCanvasElement; tall: HTMLCanvasElement; box: Box }>(undefined);
  const laid = useRef(new Map<string, Laid>());
  const frame = useRef(0);
  const [, painted] = useState(false);
  useEffect(() => void ready().then(() => painted(true)), []);
  const dense = globalThis.devicePixelRatio || 1;
  const { metres, scale, tiles } = tilesOf(view, size, dense);
  const shown = useRef({ props, tiles });
  shown.current = { props, tiles };
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const last = useRef(-PAINT_MS);
  /** At once, or when the last time is long enough ago: a finger moves the map more often than that. */
  const show = () => {
    clearTimeout(timer.current);
    const wait = last.current + PAINT_MS - performance.now();
    if (wait > 0) return void (timer.current = setTimeout(show, wait));
    last.current = performance.now();
    const c = canvas.current;
    if (c) put(c, (high.current ??= sheet()), whole.current, laid.current, shown.current.tiles, shown.current.props, dense);
  };

  useLayoutEffect(() => {
    (laid.current.clear(), (whole.current = undefined));
    if (!box || !level) return;
    const fine = WHOLE / Math.max(box.right - box.left, box.bottom - box.top);
    const f = { left: box.left, top: box.top, scale: fine, width: Math.ceil((box.right - box.left) * fine), height: Math.ceil((box.bottom - box.top) * fine) };
    whole.current = { low: sheet(), tall: sheet(), box };
    draw(whole.current.low, f, (pen) => paint(pen, level, f), true);
    draw(whole.current.tall, f, (pen) => paintTall(pen, level, f), false);
  }, [level, box]);

  const keys = tiles.map((t) => t.key).join();
  useLayoutEffect(() => {
    if (!level) return;
    const all = laid.current;
    const waiting: Tile[] = [];
    for (const t of tiles) {
      const have = all.get(t.key);
      if (have)
        (all.delete(t.key), all.set(t.key, have)); // the last used last
      else waiting.push(t);
    }
    const go = () => {
      const began = performance.now();
      do {
        const t = waiting.shift();
        if (!t) break;
        const f = { left: t.column * metres, top: t.row * metres, scale: scale * dense, width: TILE, height: TILE };
        const now: Laid = { ...t, metres, low: sheet() };
        draw(now.low, f, (pen) => paint(pen, level, f), true);
        if (isTall(level, f)) draw((now.tall = sheet()), f, (pen) => paintTall(pen, level, f), false);
        all.set(t.key, now);
      } while (performance.now() - began < FRAME_MS);
      for (const key of [...all.keys()].slice(0, Math.max(0, all.size - TILES_MOST))) if (!tiles.some((t) => t.key === key)) all.delete(key);
      if (waiting.length) frame.current = requestAnimationFrame(go);
      else show(); // once for all of them: every new picture is work for the graphics chip
    };
    if (waiting.length) frame.current = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame.current);
  }, [keys, level, box]);

  useLayoutEffect(show);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <canvas ref={canvas} className="pointer-events-none absolute left-0 top-0 h-full w-full" aria-hidden />;
});

/** Puts together what is seen. `high`: a sheet for houses and trees, which get a hole where the skater is: he may be under a roof or a tree. */
function put(
  canvas: HTMLCanvasElement,
  high: HTMLCanvasElement,
  whole: { low: HTMLCanvasElement; tall: HTMLCanvasElement; box: Box } | undefined,
  laid: ReadonlyMap<string, Laid>,
  tiles: readonly Tile[],
  { view, size, you, edges, trail, lead, gaps, stamps, dir, away, dim }: Props,
  dense: number,
) {
  const [wide, tall] = [Math.round(size.width * dense), Math.round(size.height * dense)];
  if (!wide || !tall) return; // the page has no room for it, as while the screen turns
  for (const c of [canvas, high]) if (c.width !== wide || c.height !== tall) ((c.width = wide), (c.height = tall));
  const [pen, over] = [penOf(canvas), penOf(high)];
  if (!pen || !over) return;
  const k = view.scale * dense;
  const x = (at: number) => wide / 2 + (at - view.x) * k;
  const y = (at: number) => tall / 2 + (at - view.y) * k;
  /** With edges on whole px, so that no line shows between two. */
  const lay = (on: CanvasRenderingContext2D, from: HTMLCanvasElement, b: Box) => {
    const [l, t] = [Math.round(x(b.left)), Math.round(y(b.top))];
    on.drawImage(from, l, t, Math.round(x(b.right)) - l, Math.round(y(b.bottom)) - t);
  };
  (pen.clearRect(0, 0, wide, tall), over.clearRect(0, 0, wide, tall));
  const ready = tiles.flatMap((t) => laid.get(t.key) ?? []);
  if (whole && ready.length < tiles.length) (lay(pen, whole.low, whole.box), lay(over, whole.tall, whole.box));
  for (const t of ready) {
    const b = { left: t.column * t.metres, top: t.row * t.metres, right: (t.column + 1) * t.metres, bottom: (t.row + 1) * t.metres };
    lay(pen, t.low, b);
    // what was painted once goes where the tile is
    if (ready.length < tiles.length) over.clearRect(Math.round(x(b.left)), Math.round(y(b.top)), Math.round(x(b.right)) - Math.round(x(b.left)), Math.round(y(b.bottom)) - Math.round(y(b.top))); // prettier-ignore
    if (t.tall) lay(over, t.tall, b);
  }
  if (you) {
    const r = Math.max(AROUND_PX, AROUND * view.scale) * dense;
    const soft = over.createRadialGradient(x(you[0]), y(you[1]), 0.55 * r, x(you[0]), y(you[1]), r);
    (soft.addColorStop(0, "rgb(0 0 0 / 0.8)"), soft.addColorStop(1, "rgb(0 0 0 / 0)"));
    over.globalCompositeOperation = "destination-out";
    over.fillStyle = soft;
    over.fillRect(x(you[0]) - r, y(you[1]) - r, 2 * r, 2 * r);
    over.globalCompositeOperation = "source-over";
  }
  pen.globalAlpha = coverAt(view.scale);
  pen.drawImage(high, 0, 0);
  pen.globalAlpha = 1;

  ((pen.lineCap = "round"), (pen.lineJoin = "round"));
  /** Widths and dashes in px of the page. */
  const line = (of: readonly (readonly Spot3[])[], colour: string, width: number, shift = 0, dash: readonly number[] = []) => {
    pen.beginPath();
    for (const at of of) at.forEach((p, i) => pen[i ? "lineTo" : "moveTo"](x(p[0]) + shift * dense, y(p[1]) + shift * dense));
    pen.setLineDash(dash.map((n) => n * dense));
    ((pen.strokeStyle = colour), (pen.lineWidth = width * dense));
    pen.stroke();
  };
  lines(line, edges, view.scale);
  for (const { how, age, at } of pieces(trail ?? [])) {
    const dash = how === AIR ? [0.1, 9] : how === FOOT ? [7, 9] : [];
    pen.globalAlpha = 0.12 + 0.88 * age * age;
    line([at], "rgb(20 12 4 / 0.55)", 8, 0, dash);
    line([at], how === FOOT ? "#cfc6b4" : "#fffdf4", 4, 0, dash);
  }
  pen.globalAlpha = 1;
  if (lead && you) {
    line([[you, lead]], "rgb(20 8 4 / 0.55)", 7.5, 0, [13, 12]);
    line([[you, lead]], "#ff7a4d", 4, 0, [13, 12]);
  }
  for (const { at, to, open } of gaps) {
    pen.globalAlpha = open ? 1 : 0.8;
    line([[at, to]], "rgb(20 12 4 / 0.7)", 9, 0, [1, 9]);
    line([[at, to]], "#f0b429", 5, 0, [1, 9]);
    // a mark where one takes off, an arrow where one has to come down
    pen.setLineDash([]);
    ((pen.fillStyle = "#f0b429"), (pen.strokeStyle = "#17130f"), (pen.lineWidth = 2.5 * dense));
    (pen.beginPath(), pen.arc(x(at[0]), y(at[1]), 6 * dense, 0, 2 * Math.PI), pen.fill(), pen.stroke());
    (pen.save(), pen.translate(x(to[0]), y(to[1])), pen.rotate(Math.atan2(to[0] - at[0], at[1] - to[1])), pen.scale(dense, dense));
    const arrow = new Path2D("M0-4L11 13 0 8-11 13Z");
    ((pen.lineWidth = 2.5), pen.fill(arrow), pen.stroke(arrow), pen.restore());
  }
  pen.globalAlpha = 1;

  /** With its zero at this px of the page. */
  const place = (left: number, top: number, how: () => void) => {
    pen.save();
    (pen.translate(left, top), pen.scale(dense, dense));
    how();
    pen.restore();
  };
  pen.setLineDash([]);
  const set = (s: Stamp) => place(x(s.at[0]), y(s.at[1]), () => stamp(pen, s));
  stamps.forEach((s) => s.kind !== "pin" && set(s));
  if (you) place(x(you[0]), y(you[1]), () => board(pen, dir));
  stamps.forEach((s) => s.kind === "pin" && set(s));
  if (away) place(wide / 2 + away.x * dense, tall / 2 + away.y * dense, () => arrow(pen, away.turn, away.text));

  // the lens: dark in the corners
  if (dim) ((pen.fillStyle = "rgb(10 12 22 / 0.55)"), pen.fillRect(0, 0, wide, tall));
  const lens = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [part, dark] of [[0.52, 0], [0.82, 0.3], [1, 0.66]] as const) lens.addColorStop(part, `rgb(6 9 24 / ${dark})`); // prettier-ignore
  pen.save();
  (pen.translate(0.44 * wide, 0.44 * tall), pen.scale(0.72 * wide, 0.78 * tall));
  ((pen.fillStyle = lens), pen.fillRect(-1, -1, 3, 3));
  pen.restore();
}
/** Steel for rails, a painted edge for ledges. */
function lines(line: (of: readonly (readonly Spot3[])[], colour: string, width: number, shift?: number) => void, marked: readonly Mark[], scale: number) {
  const wide = Math.max(3.5, Math.min(9, scale * 0.55));
  const of = (kind: Mark["kind"]) => marked.filter((m) => m.kind === kind).map((m) => m.at);
  const [ledges, rails] = [of("ledge"), of("rail")];
  line(ledges, "rgb(0 0 0 / 0.55)", wide + 3, 2);
  line(ledges, "#5a1d10", wide + 2);
  line(ledges, "#e0612c", wide);
  line(ledges, "#ffc08a", wide * 0.3, -wide * 0.25);
  line(rails, "rgb(0 0 0 / 0.6)", wide + 3, 3.5);
  line(rails, "#1b2028", wide + 2);
  line(rails, "#8fa0b2", wide);
  line(rails, "#f4f9ff", wide * 0.35, -wide * 0.22);
}
