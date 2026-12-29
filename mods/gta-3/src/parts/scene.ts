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
          p.path.lineTo(c, d);
          p.path.lineTo(e, f);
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

const scratch: Record<string, HTMLCanvasElement> = {};
function spare(name: string, width: number, height: number) {
  const c = (scratch[name] ??= document.createElement("canvas"));
  c.width = width; // also wipes it
  c.height = height;
  return c.getContext("2d")!;
}

/** Paints the city at night: lit streets, buildings that stand up, light on the shore. Every triangle is filled only
 * once; shadows and outlines are copies of the finished layer, which costs next to nothing. */
export function paint(canvas: HTMLCanvasElement, city: City, f: Frame, dpr: number, texture?: HTMLCanvasElement) {
  const w = (canvas.width = Math.round(f.width * dpr));
  const h = (canvas.height = Math.round(f.height * dpr));
  const g = canvas.getContext("2d")!;
  const px = f.scale * dpr;
  const [mx, my] = [f.width / 2 / f.scale, f.height / 2 / f.scale];
  const near = patchesOf(city).map((l) => l.filter(({ box: [a, b, c, d] }) => a < f.x + mx && c > f.x - mx && b < f.y + my && d > f.y - my));
  /** One layer in one colour, on a canvas of its own. */
  const flat = (layer: number, colour: string) => {
    const s = spare("layer", w, h);
    s.setTransform(px, 0, 0, -px, w / 2 - f.x * px, h / 2 + f.y * px);
    s.fillStyle = colour;
    for (const p of near[layer]!) s.fill(p.path);
    s.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 2; i++) s.drawImage(s.canvas, 0, 0); // closes the hairlines between triangles
    s.globalCompositeOperation = "source-in";
    return s;
  };
  const recolour = (s: CanvasRenderingContext2D, colour: string) => {
    s.fillStyle = colour;
    s.fillRect(0, 0, w, h);
  };
  const put = (s: CanvasRenderingContext2D, dx = 0, dy = 0) => g.drawImage(s.canvas, dx * dpr, dy * dpr);

  g.fillStyle = "#060c13";
  g.fillRect(0, 0, w, h);
  /* the shore catches the light of the city: painted tiny, so that enlarging it blurs it */
  const small = 24 * dpr;
  const sw = Math.ceil(w / small);
  const sh = Math.ceil(h / small);
  const shore = spare("shore", sw, sh);
  shore.setTransform(px / small, 0, 0, -px / small, sw / 2 - (f.x * px) / small, sh / 2 + (f.y * px) / small);
  shore.fillStyle = "#1d3a4c";
  LAYERS.forEach(({ what }, i) => {
    if (what === "land" || what === "shore" || what === "sand") for (const p of near[i]!) shore.fill(p.path);
  });
  g.imageSmoothingQuality = "high";
  g.globalAlpha = 0.6;
  g.drawImage(shore.canvas, w / 2 - (sw * small) / 2, h / 2 - (sh * small) / 2, sw * small, sh * small);
  g.globalAlpha = 1;

  LAYERS.forEach(({ what, colour }, i) => {
    if (!near[i]!.length) return;
    if (what === "building") {
      const s = flat(i, "#0c151d");
      for (let d = Math.max(2, Math.min(7, 7 * f.scale)); d > 0; d -= 1) put(s, d, d);
      recolour(s, "#4a6275");
      put(s);
      recolour(s, colour);
      put(s, 0.8, 0.8);
      windows(g, near[i]!, (x, y) => [w / 2 + (x - f.x) * px, h / 2 - (y - f.y) * px], 1.7 * dpr);
    } else if (what === "road" || what === "bridge") {
      const s = flat(i, "#05090d");
      for (const [dx, dy] of [
        [1.4, 0],
        [-1.4, 0],
        [0, 1.4],
        [0, -1.4],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, -1],
      ] as const)
        put(s, dx, dy);
      recolour(s, colour);
      put(s);
    } else put(flat(i, colour));
  });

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
    g.drawImage(texture, 0, 0, w, h);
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
    const g = sprite.getContext("2d")!;
    const light = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    light.addColorStop(0, "rgb(255 170 64 / 0.5)");
    light.addColorStop(0.45, "rgb(240 140 44 / 0.2)");
    light.addColorStop(1, "rgb(230 120 30 / 0)");
    g.fillStyle = light;
    g.fillRect(0, 0, 96, 96);
  }
  return sprite;
}
