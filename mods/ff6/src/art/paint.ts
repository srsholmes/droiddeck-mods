import type { Camera } from "../logic/camera.ts";
import { tile, type Frame, type RoomMap } from "../logic/room.ts";

const TILE = 16;

const SEA = "#16458c";

/** Short light strokes, always the same ones in the same place. */
function waves(g: CanvasRenderingContext2D, part: Frame) {
  g.fillStyle = "#2a62ad";
  for (let y = 0; y < part.h * 2; y++)
    for (let x = 0; x < part.w; x++) {
      const at = ((x + part.x) * 37 + (y + part.y * 2) * 101) % 13;
      g.fillRect(x * TILE + at, y * 8 + (at % 5), 5, 1);
    }
}

/** Paints part of a room once, at one canvas pixel per game pixel. */
export function paintRegion(map: RoomMap, sheets: Map<string, HTMLCanvasElement>, part: Frame, sea = false): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = part.w * TILE;
  canvas.height = part.h * TILE;
  const g = canvas.getContext("2d")!;
  g.fillStyle = sea ? SEA : (map.backdrop ?? "#080820");
  g.fillRect(0, 0, canvas.width, canvas.height);
  if (sea) waves(g, part);
  for (const layer of map.layers)
    for (let y = 0; y < part.h; y++)
      for (let x = 0; x < part.w; x++) {
        const value = layer[(y + part.y) * map.width + x + part.x]!;
        if (!value) continue;
        const t = tile(map, value);
        const sheet = t && sheets.get(t.sheet.image);
        if (!sheet) continue;
        if (t.flipX || t.flipY) {
          g.setTransform(t.flipX ? -1 : 1, 0, 0, t.flipY ? -1 : 1, (x + (t.flipX ? 1 : 0)) * TILE, (y + (t.flipY ? 1 : 0)) * TILE);
          g.drawImage(sheet, t.sx, t.sy, TILE, TILE, 0, 0, TILE, TILE);
          g.setTransform(1, 0, 0, 1, 0, 0);
        } else g.drawImage(sheet, t.sx, t.sy, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
      }
  return canvas;
}

/** Our own little drawings, one letter per pixel. The game draws its chests as separate objects, so the map has none. */
const COLOURS: Record<string, string> = { k: "#1b0d08", b: "#7a3f1c", l: "#b8692c", h: "#e79a4b", g: "#ffd65c", w: "#fff4c2", d: "#3a2418", c: "#ffe9a8" };
const CHEST = [
  "..kkkkkkkkkk..",
  ".kllhhhhhhllk.",
  "kllhhhhhhhhllk",
  "kblllllllllbbk",
  "kgggggwwgggggk",
  "kbbbbkwgkbbbbk",
  "kllllkggkllllk",
  "kbllllkklllbbk",
  "kblllllllllbbk",
  "kbbbbbbbbbbbbk",
  ".kkkkkkkkkkkk.",
];
const OPEN = [
  "..kkkkkkkkkk..",
  ".kbbbbbbbbbbk.",
  "kbkkkkkkkkkkbk",
  "kkddddddddddkk",
  "kggggggggggggk",
  "kbbbbbbbbbbbbk",
  "kbbbbbbbbbbbbk",
  "kbbbbbbbbbbbbk",
  ".kkkkkkkkkkkk.",
];
const EXIT = ["....kk....", "...kcck...", "..kcccck..", ".kcccccck.", "kcccccccck", "kkkkcckkkk", "...kcck...", "...kkkk..."];

function stamp(g: CanvasRenderingContext2D, art: string[], x: number, y: number, size: number) {
  art.forEach((row, r) =>
    [...row].forEach((c, i) => {
      if (c === ".") return;
      g.fillStyle = COLOURS[c]!;
      g.fillRect(Math.round(x + i * size), Math.round(y + r * size), Math.ceil(size), Math.ceil(size));
    }),
  );
}

export interface Scene {
  region: HTMLCanvasElement;
  part: Frame;
  frame: Frame;
  camera: Camera;
  player?: { x: number; y: number };
  /** open: undefined when the game did not say. */
  chests: { x: number; y: number; open?: boolean }[];
  exits: { x: number; y: number }[];
}

let shade: HTMLCanvasElement | undefined;

/** The map in the dark, with light falling where it matters: on the party and on what is still closed. */
export function paintScene(canvas: HTMLCanvasElement, s: Scene) {
  const g = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const { scale, x: ox, y: oy } = s.camera;
  const step = TILE * scale;
  const middle = (p: { x: number; y: number }) => [ox + (p.x + 0.5) * step, oy + (p.y + 0.5) * step] as const;
  const box = [ox + s.frame.x * step, oy + s.frame.y * step, s.frame.w * step, s.frame.h * step] as const;

  g.clearRect(0, 0, width, height);
  g.save();
  g.beginPath();
  g.rect(...box);
  g.clip();
  g.imageSmoothingEnabled = scale < 1;
  g.drawImage(s.region, ox + s.part.x * step, oy + s.part.y * step, s.part.w * step, s.part.h * step);

  shade ??= document.createElement("canvas");
  shade.width = width;
  shade.height = height;
  const d = shade.getContext("2d")!;
  d.fillStyle = "rgb(7 6 26 / 0.62)";
  d.fillRect(0, 0, width, height);
  const lights = [
    ...(s.player ? [{ at: middle(s.player), r: Math.max(step * 7, height * 0.42), warm: "255 196 120", glow: 0.16 }] : []),
    ...s.chests.filter((c) => c.open !== true).map((c) => ({ at: middle(c), r: Math.max(step * 2.6, 60), warm: "255 206 92", glow: 0.5 })),
  ];
  const light = (c: CanvasRenderingContext2D, [x, y]: readonly [number, number], r: number, colour: string, strength: number) => {
    const ray = c.createRadialGradient(x, y, 0, x, y, r);
    ray.addColorStop(0, `rgb(${colour} / ${strength})`);
    ray.addColorStop(0.45, `rgb(${colour} / ${strength * 0.6})`);
    ray.addColorStop(1, `rgb(${colour} / 0)`);
    c.fillStyle = ray;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  d.globalCompositeOperation = "destination-out";
  for (const l of lights) light(d, l.at, l.r, "0 0 0", 1);
  g.drawImage(shade, 0, 0);
  g.globalCompositeOperation = "soft-light";
  for (const l of lights) light(g, l.at, l.r, l.warm, 1);
  g.globalCompositeOperation = "lighter";
  for (const l of lights) light(g, l.at, l.r * 0.7, l.warm, l.glow);
  g.globalCompositeOperation = "source-over";
  g.restore();

  // Signs keep a readable size when the whole room is shown small.
  const size = Math.max(scale, height / 420);
  const sign = (art: string[], p: { x: number; y: number }) => {
    const [x, y] = middle(p);
    stamp(g, art, x - (art[0]!.length * size) / 2, y - (art.length * size) / 2, size);
  };
  for (const e of s.exits) sign(EXIT, e);
  for (const c of s.chests) {
    g.globalAlpha = c.open ? 0.6 : 1;
    sign(c.open ? OPEN : CHEST, c);
  }
  g.globalAlpha = 1;
}
