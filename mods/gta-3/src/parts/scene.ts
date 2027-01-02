import { LAYERS } from "../logic/night.ts";
import type { City } from "./art.tsx";

/** Part of the city in metres: middle, and the size of the picture in CSS px. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  /** CSS px for a metre. */
  scale: number;
}

/** Triangles of one layer that lie together, so that only those in view are painted. */
interface Patch {
  box: [number, number, number, number];
  path: Path2D;
  triangles: number[];
}
/** Metres. */
const PATCH = 150;
const patches = new WeakMap<City, Patch[][]>();
/** The city cut into patches, for each entry of LAYERS. Made once. */
function patchesOf(city: City): Patch[][] {
  let all = patches.get(city);
  if (!all) {
    all = LAYERS.map((_, layer) => {
      const cells = new Map<string, Patch>();
      for (const { layers } of city.tiles) {
        const t = layers[layer]!;
        for (let i = 0; i + 5 < t.length; i += 6) {
          const [a, b, c, d, e, f] = t.slice(i, i + 6) as [number, number, number, number, number, number];
          const key = `${Math.floor(a / PATCH)},${Math.floor(b / PATCH)}`;
          let p = cells.get(key);
          if (!p) cells.set(key, (p = { box: [a, b, a, b], path: new Path2D(), triangles: [] }));
          p.path.moveTo(a, b);
          // all the same way round: filled as one shape, neighbours then leave no line between them and don't cancel each other out
          if ((c - a) * (f - b) - (e - a) * (d - b) < 0) (p.path.lineTo(e, f), p.path.lineTo(c, d));
          else (p.path.lineTo(c, d), p.path.lineTo(e, f));
          p.path.closePath();
          p.triangles.push(a, b, c, d, e, f);
          p.box = [Math.min(p.box[0], a, c, e), Math.min(p.box[1], b, d, f), Math.max(p.box[2], a, c, e), Math.max(p.box[3], b, d, f)];
        }
      }
      return [...cells.values()];
    });
    patches.set(city, all);
  }
  return all;
}

let last: { of: HTMLCanvasElement; canvas: HTMLCanvasElement } | undefined;
/** The texture as large as the picture, kept: scaling it while blending it in costs more than twice as much. */
function sized(texture: HTMLCanvasElement, width: number, height: number) {
  if (last?.of !== texture || last.canvas.width !== width || last.canvas.height !== height) {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    canvas.getContext("2d", { willReadFrequently: true })!.drawImage(texture, 0, 0, width, height);
    last = { of: texture, canvas };
  }
  return last.canvas;
}

/**
 * Paints the city at night: lit streets, buildings that stand up, light on the shore. Shapes are filled one over the other. Copies of whole
 * layers would be simpler, but the processor paints this, and took the handheld two seconds for them.
 */
export function paint(g: CanvasRenderingContext2D, city: City, f: Frame, dpr: number, texture?: HTMLCanvasElement) {
  const [w, h] = [Math.round(f.width * dpr), Math.round(f.height * dpr)];
  const px = f.scale * dpr;
  // shadows and outlines reach up to 8 px beyond their shapes
  const [mx, my] = [(f.width / 2 + 8) / f.scale, (f.height / 2 + 8) / f.scale];
  const near = patchesOf(city).map((l) => l.filter(({ box: [a, b, c, d] }) => a < f.x + mx && c > f.x - mx && b < f.y + my && d > f.y - my));
  const shapes = near.map((l) => {
    const all = new Path2D();
    for (const { path } of l) all.addPath(path);
    return all;
  });
  /** From here on in metres, moved by CSS px. */
  const world = (dx = 0, dy = 0) => g.setTransform(px, 0, 0, -px, w / 2 - f.x * px + dx * dpr, h / 2 + f.y * px + dy * dpr);
  const fill = (shape: Path2D, colour: string, dx = 0, dy = 0) => {
    world(dx, dy);
    g.fillStyle = colour;
    g.fill(shape);
  };

  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#060c13";
  g.fillRect(0, 0, w, h);
  /* the shore catches the light of the city: painted tiny, so that enlarging it blurs it */
  const small = 24 * dpr;
  const [sw, sh] = [Math.ceil(w / small), Math.ceil(h / small)];
  const shore = Object.assign(document.createElement("canvas"), { width: sw, height: sh });
  const s = shore.getContext("2d", { willReadFrequently: true })!;
  s.setTransform(px / small, 0, 0, -px / small, sw / 2 - (f.x * px) / small, sh / 2 + (f.y * px) / small);
  s.fillStyle = "#1d3a4c";
  LAYERS.forEach(({ what }, i) => (what === "land" || what === "shore" || what === "sand") && s.fill(shapes[i]!));
  // in two steps: smooth up to a small one, then simply, which costs the processor an eighth
  const soft = Object.assign(document.createElement("canvas"), { width: sw * 8, height: sh * 8 });
  const m = soft.getContext("2d", { willReadFrequently: true })!;
  m.imageSmoothingQuality = "high";
  m.drawImage(shore, 0, 0, soft.width, soft.height);
  g.globalAlpha = 0.6;
  g.drawImage(soft, w / 2 - (sw * small) / 2, h / 2 - (sh * small) / 2, sw * small, sh * small);
  g.globalAlpha = 1;

  g.lineJoin = "round";
  LAYERS.forEach(({ what, colour }, i) => {
    const shape = shapes[i]!;
    if (!near[i]!.length) return;
    if (what === "building") {
      for (let d = Math.max(2, Math.min(7, 7 * f.scale)); d > 0; d -= 1) fill(shape, "#0c151d", d, d);
      fill(shape, "#4a6275");
      fill(shape, colour, 0.8, 0.8);
      g.setTransform(1, 0, 0, 1, 0, 0);
      windows(g, near[i]!, (x, y) => [w / 2 + (x - f.x) * px, h / 2 - (y - f.y) * px], 1.7 * dpr);
      return;
    }
    if (what === "road" || what === "bridge") {
      world();
      ((g.strokeStyle = "#05090d"), (g.lineWidth = 2.8 / f.scale));
      g.stroke(shape);
    }
    fill(shape, colour);
  });
  g.setTransform(1, 0, 0, 1, 0, 0);

  /* street lamps on wet asphalt */
  g.globalCompositeOperation = "lighter";
  const glow = glowSprite();
  for (const [x, y] of city.lamps) {
    const [a, b] = [w / 2 + (x - f.x) * px, h / 2 - (y - f.y) * px];
    const r = Math.max(9, Math.min(34, 42 * f.scale)) * dpr;
    if (a > -r && b > -r && a < w + r && b < h + r) g.drawImage(glow, a - r, b - r, 2 * r, 2 * r);
  }
  if (texture) {
    g.globalCompositeOperation = "soft-light";
    g.globalAlpha = 0.75;
    g.drawImage(sized(texture, w, h), 0, 0);
    g.globalAlpha = 1;
  }
  g.globalCompositeOperation = "source-over";
}

/** A few lit windows, always at the same places. */
function windows(g: CanvasRenderingContext2D, near: Patch[], at: (x: number, y: number) => [number, number], size: number) {
  g.fillStyle = "#d9952e";
  for (const { triangles: t } of near)
    for (let i = 0; i + 5 < t.length; i += 6) {
      const [bx, by, cx, cy] = [t[i + 2]! - t[i]!, t[i + 3]! - t[i + 1]!, t[i + 4]! - t[i]!, t[i + 5]! - t[i + 1]!];
      if (Math.abs(bx * cy - cx * by) < 260 || (i * 7919) % 5 > 1) continue;
      const u = 0.2 + ((i * 37) % 17) / 40;
      const v = 0.15 + ((i * 53) % 13) / 40;
      g.fillRect(...at(t[i]! + bx * u + cx * v, t[i + 1]! + by * u + cy * v), size, size);
    }
}

let sprite: HTMLCanvasElement | undefined;
function glowSprite() {
  if (!sprite) {
    sprite = Object.assign(document.createElement("canvas"), { width: 96, height: 96 });
    const g = sprite.getContext("2d", { willReadFrequently: true })!;
    const light = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    light.addColorStop(0, "rgb(255 170 64 / 0.5)");
    light.addColorStop(0.45, "rgb(240 140 44 / 0.2)");
    light.addColorStop(1, "rgb(230 120 30 / 0)");
    g.fillStyle = light;
    g.fillRect(0, 0, 96, 96);
  }
  return sprite;
}
