import type { Art } from "../art/use-art.ts";
import { kindOf } from "../data/kinds.ts";
import { type Camera, type Size, toScreen } from "../logic/camera.ts";
import { boxAround, type Box, type Shape } from "../logic/geometry.ts";
import type { shown } from "../logic/icons.ts";
import { glyphs } from "./glyph.tsx";

/** The rooms the player may see, ready to be drawn from any distance. Made again only when a room is added. */
export interface Rooms {
  /** Painted: the game's painting. Else our own drawing of the rooms, already cut out. */
  picture: HTMLCanvasElement;
  /** Where the picture may be seen; only with the game's painting. */
  mask?: HTMLCanvasElement;
  box: Box;
}

const VISITED = "2";

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return [canvas, canvas.getContext("2d")!] as const;
}

/** One path for all rooms of a state, so that no seam shows between neighbours. */
function trace(c: CanvasRenderingContext2D, rooms: Shape[], wanted: (index: number) => boolean, box: Box, scale: number) {
  c.beginPath();
  rooms.forEach((shape, index) => {
    if (!wanted(index)) return;
    for (let i = 0; i < shape.length; i += 2) {
      const [x, y] = [(shape[i]! - box.left) * scale, (box.top - shape[i + 1]!) * scale];
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.closePath();
  });
}

const MASK = 1024;

/** The game's painting, with a mask of its own: visited rooms, and dimly those only seen from next door. */
export function paintedRooms(painting: HTMLCanvasElement, box: Box, rooms: Shape[], seen: string): Rooms {
  const scale = MASK / Math.max(box.right - box.left, box.top - box.bottom);
  const [mask, c] = canvasOf((box.right - box.left) * scale, (box.top - box.bottom) * scale);
  c.filter = "blur(1.5px)";
  c.fillStyle = "rgb(255 255 255 / 0.4)";
  trace(c, rooms, (i) => seen[i] === "1", box, scale);
  c.fill();
  c.fillStyle = "#fff";
  trace(c, rooms, (i) => seen[i] === VISITED, box, scale);
  c.fill();
  return { picture: painting, mask, box };
}

/** Without the painting: the rooms as shapes full of light, with a pale rim. */
export function drawnRooms(light: string, rooms: Shape[], seen: string): Rooms | undefined {
  const around = boxAround(rooms.filter((_, i) => seen[i] === VISITED || seen[i] === "1"));
  if (!around) return undefined;
  const box = { left: around.left - 20, right: around.right + 20, bottom: around.bottom - 20, top: around.top + 20 };
  const scale = Math.min(3, 2048 / (box.right - box.left), 1536 / (box.top - box.bottom));
  const [picture, c] = canvasOf((box.right - box.left) * scale, (box.top - box.bottom) * scale);
  const { width, height } = picture;
  c.lineJoin = "round";
  for (const [state, strength] of [
    ["1", 0.4],
    [VISITED, 1],
  ] as const) {
    trace(c, rooms, (i) => seen[i] === state, box, scale);
    c.globalAlpha = strength;
    c.shadowColor = "rgb(126 200 255 / 0.9)";
    c.shadowBlur = 9 * scale;
    c.strokeStyle = "#d5eeff";
    c.lineWidth = 2.2 * scale;
    c.stroke();
    c.shadowBlur = 0;
    const fill = c.createLinearGradient(0, 0, width * 0.35, height);
    fill.addColorStop(0, "#1f5f86");
    fill.addColorStop(0.5, "#143a63");
    fill.addColorStop(1, "#131f47");
    c.globalAlpha = 1;
    c.globalCompositeOperation = strength === 1 ? "source-over" : "source-atop";
    c.fillStyle = fill;
    if (strength === 1) c.fill();
    c.globalCompositeOperation = "source-over";
  }
  // Pools of light, only on what is there already.
  c.globalCompositeOperation = "source-atop";
  rooms.forEach((shape, i) => {
    const b = seen[i] === VISITED && boxAround([shape]);
    if (!b) return;
    const [x, y, r] = [((b.left + b.right) / 2 - box.left) * scale, (box.top - b.top * 0.65 - b.bottom * 0.35) * scale, (b.right - b.left) * 0.75 * scale];
    const glow = c.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, i % 4 === 0 ? light : "#6fc6ee");
    glow.addColorStop(1, "rgb(60 130 190 / 0)");
    c.globalAlpha = i % 4 === 0 ? 0.42 : 0.38;
    c.fillStyle = glow;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  });
  // Darker towards the walls, as in a cave.
  c.globalAlpha = 1;
  trace(c, rooms, (i) => seen[i] === VISITED, box, scale);
  c.shadowColor = "rgb(3 10 26 / 0.95)";
  c.shadowBlur = 16 * scale;
  c.strokeStyle = "rgb(4 14 34 / 0.55)";
  c.lineWidth = 1;
  c.save();
  c.clip();
  // Everything but the rooms, so that only its shadow falls into them.
  c.rect(-width, -height, width * 3, height * 3);
  c.fillStyle = "#000";
  c.fill("evenodd");
  c.restore();
  return { picture, box };
}

/** An empty sheet, measured in CSS pixels. `ratio`: device pixels per CSS pixel. */
function clean(target: HTMLCanvasElement, ratio: number) {
  const c = target.getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = 1;
  c.clearRect(0, 0, target.width, target.height);
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.imageSmoothingQuality = "high";
  return c;
}

const overlaps = (at: { x: number; y: number }, width: number, height: number, size: Size) =>
  at.x < size.width && at.y < size.height && at.x + width > 0 && at.y + height > 0;

/** Every area on its own sheet first, because a mask must not touch its neighbours. */
export function drawRooms(target: HTMLCanvasElement, sheet: HTMLCanvasElement, areas: Rooms[], camera: Camera, size: Size, ratio: number) {
  const c = clean(target, ratio);
  for (const { box, mask, picture } of areas) {
    const from = toScreen(camera, size, box.left, box.top);
    const [width, height] = [(box.right - box.left) * camera.scale, (box.top - box.bottom) * camera.scale];
    if (!overlaps(from, width, height, size)) continue;
    if (mask) {
      if (sheet.width !== target.width || sheet.height !== target.height) [sheet.width, sheet.height] = [target.width, target.height];
      const s = clean(sheet, ratio);
      s.drawImage(mask, from.x, from.y, width, height);
      s.globalCompositeOperation = "source-in";
      s.drawImage(picture, from.x, from.y, width, height);
      c.drawImage(sheet, 0, 0, size.width, size.height);
    } else c.drawImage(picture, from.x, from.y, width, height);
  }
}

export interface Pins {
  icons: ReturnType<typeof shown>;
  /** Markers the game puts on its map for the story, and the soul link. In game units. */
  goals: Point[];
  soul: Point | undefined;
  /** A kind was tapped, so all others step back. */
  chosen: boolean;
}
export interface Point {
  x: number;
  y: number;
}

/** The game's picture, or our drawing until it is there. */
function stamp(c: CanvasRenderingContext2D, art: Art, texture: string | undefined, glyph: keyof typeof glyphs, at: Point, s: number, ratio: number) {
  c.shadowColor = "rgb(2 6 14 / 0.95)";
  c.shadowBlur = 6 * ratio;
  const picture = texture && art.picture(texture);
  if (picture) c.drawImage(picture, at.x - s / 2, at.y - s / 2, s, s);
  else {
    const { d, colour } = glyphs[glyph];
    c.save();
    c.translate(at.x - s * 0.36, at.y - s * 0.36);
    c.scale((s * 0.72) / 24, (s * 0.72) / 24);
    c.fillStyle = colour;
    c.fill(new Path2D(d), "evenodd");
    c.restore();
  }
  c.shadowBlur = 0;
}

export function drawPins(target: HTMLCanvasElement, { icons, goals, soul, chosen }: Pins, camera: Camera, size: Size, ratio: number, art: Art) {
  const c = clean(target, ratio);
  const side = camera.scale < 0.9 ? 22 : 30;
  const off = (at: Point) => at.x < -40 || at.y < -40 || at.x > size.width + 40 || at.y > size.height + 40;
  for (const goal of goals) {
    const at = toScreen(camera, size, goal.x, goal.y);
    if (off(at)) continue;
    c.globalAlpha = chosen ? 0.4 : 1;
    const glow = c.createRadialGradient(at.x, at.y, 6, at.x, at.y, 40);
    glow.addColorStop(0, "rgb(255 214 120 / 0.55)");
    glow.addColorStop(1, "rgb(255 190 80 / 0)");
    c.fillStyle = glow;
    c.fillRect(at.x - 40, at.y - 40, 80, 80);
    c.strokeStyle = "#ffe2a0";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(at.x, at.y, 17, 0, 7);
    c.stroke();
    c.fillStyle = "#fff3cf";
    c.beginPath();
    c.arc(at.x, at.y, 4, 0, 7);
    c.fill();
  }
  for (const { icon, lit } of [...icons].sort((a, b) => Number(a.lit) - Number(b.lit))) {
    const kind = kindOf(icon.kind)!;
    const at = toScreen(camera, size, icon.x, icon.y);
    const s = lit ? side + 8 : side;
    if (off(at)) continue;
    c.globalAlpha = chosen && !lit ? 0.3 : icon.dark ? 0.45 : 1;
    if (lit) {
      const glow = c.createRadialGradient(at.x, at.y, 0, at.x, at.y, s);
      glow.addColorStop(0, "rgb(255 200 95 / 0.6)");
      glow.addColorStop(1, "rgb(255 190 80 / 0)");
      c.fillStyle = glow;
      c.fillRect(at.x - s, at.y - s, 2 * s, 2 * s);
      c.beginPath();
      c.arc(at.x, at.y, s * 0.72, 0, 7);
      c.lineWidth = 2;
      c.strokeStyle = icon.known ? "#ffe2a0" : "rgb(255 226 160 / 0.6)";
      c.setLineDash(icon.known ? [] : [5, 5]);
      c.stroke();
      c.setLineDash([]);
    }
    stamp(c, art, kind.texture, kind.glyph, at, s, ratio);
    if (kind.count) {
      c.font = '800 16px "Alegreya Sans"';
      c.textAlign = "center";
      c.lineWidth = 4;
      c.strokeStyle = "rgb(2 6 14 / 0.9)";
      c.strokeText(`${kind.count}`, at.x + s * 0.42, at.y + s * 0.5);
      c.fillStyle = "#dff4ff";
      c.fillText(`${kind.count}`, at.x + s * 0.42, at.y + s * 0.5);
    }
  }
  if (soul) {
    c.globalAlpha = chosen ? 0.4 : 1;
    const at = toScreen(camera, size, soul.x, soul.y);
    if (!off(at)) stamp(c, art, "soulFlameIcon", "soul", { x: at.x, y: at.y - 6 }, side + 4, ratio);
  }
  c.globalAlpha = 1;
}
