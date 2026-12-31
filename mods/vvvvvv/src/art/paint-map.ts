import { css, type Colour } from "../logic/colours.ts";
import { PICTURE, ROOM, roomAt, roomNumber, SIDE, TOWER, type Mark, type Room } from "../logic/ship-map.ts";
import type { Picture } from "./files.ts";
import { spritePoints } from "./sprites.ts";

export const PLAIN: Colour = [92, 170, 214];
const GOLD: Colour = [254, 240, 88];

interface Scene {
  /** "1" for rooms the player has been in. */
  seen: string;
  marks: readonly Mark[];
  colours: readonly (Colour | undefined)[];
  minimap?: Picture;
  covered?: Picture;
  sprites?: Picture;
}

/**
 * The ship's map with depth: where the player has not been is a dark, ribbed floor; visited rooms stand on it as raised
 * tiles that throw a shadow and give off their region's colour. The game's own points stay hard, `s` real pixels each;
 * only light and shadow are soft.
 */
export function paintMap(canvas: HTMLCanvasElement, s: number, { seen, marks, colours, minimap, covered, sprites }: Scene): void {
  const [w, h] = [PICTURE.w * s, PICTURE.h * s];
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext("2d")!;
  pen.imageSmoothingEnabled = false;
  const been = (x: number, y: number) => x >= 0 && x < SIDE && y >= 0 && y < SIDE && seen[y * SIDE + x] === "1";
  const rooms = [...seen].flatMap((c, n) => (c === "1" ? [roomAt(n)] : []));

  pen.fillStyle = "#0b1018";
  pen.fillRect(0, 0, w, h);
  if (covered) {
    pen.globalAlpha = 0.75;
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) pen.drawImage(covered.canvas, x * ROOM.w * s, y * ROOM.h * s, ROOM.w * s, ROOM.h * s);
    pen.globalAlpha = 1;
    pen.globalCompositeOperation = "multiply"; // its grey, at night
    pen.fillStyle = "rgb(88 108 176)";
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = "source-over";
  }
  const deep = pen.createLinearGradient(0, 0, 0, h);
  deep.addColorStop(0, "rgb(4 7 14 / 0.5)");
  deep.addColorStop(1, "rgb(4 7 14 / 0.1)");
  pen.fillStyle = deep;
  pen.fillRect(0, 0, w, h);

  // the visited rooms alone
  const top = new OffscreenCanvas(w, h);
  const on = top.getContext("2d")!;
  on.imageSmoothingEnabled = false;
  for (const [x, y] of rooms) {
    const [rx, ry, rw, rh] = [x * ROOM.w * s, y * ROOM.h * s, ROOM.w * s, ROOM.h * s];
    const colour = colours[y * SIDE + x] ?? PLAIN;
    if (minimap) on.drawImage(minimap.canvas, x * ROOM.w, y * ROOM.h, ROOM.w, ROOM.h, rx, ry, rw, rh);
    else {
      on.fillStyle = "#05080f";
      on.fillRect(rx, ry, rw, rh);
      // a line all around, faint towards rooms the player knows
      const side = (known: boolean, left: number, top: number, wide: number, high: number) => {
        on.fillStyle = css(colour, known ? 0.16 : 1);
        on.fillRect(left, top, wide, high);
      };
      side(been(x, y - 1), rx, ry, rw, s);
      side(been(x, y + 1), rx, ry + rh - s, rw, s);
      side(been(x - 1, y), rx, ry, s, rh);
      side(been(x + 1, y), rx + rw - s, ry, s, rh);
    }
    on.globalCompositeOperation = "lighter";
    const lit = on.createLinearGradient(0, ry, 0, ry + rh);
    lit.addColorStop(0, css(colour, 0.34));
    lit.addColorStop(1, css(colour, 0.12));
    on.fillStyle = lit;
    on.fillRect(rx, ry, rw, rh);
    on.globalCompositeOperation = "source-over";
  }
  const shape = (colour: string) => {
    const copy = new OffscreenCanvas(w, h);
    const c = copy.getContext("2d")!;
    c.drawImage(top, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = colour;
    c.fillRect(0, 0, w, h);
    return copy;
  };
  pen.filter = `blur(${7 * s}px) saturate(1.6)`;
  pen.globalCompositeOperation = "lighter";
  pen.drawImage(top, 0, 0);
  pen.drawImage(top, 0, 0);
  pen.globalCompositeOperation = "source-over";
  pen.filter = `blur(${2 * s}px)`;
  pen.globalAlpha = 0.85;
  pen.drawImage(shape("#000"), s, 3 * s);
  pen.globalAlpha = 1;
  pen.filter = "brightness(0.38)";
  pen.drawImage(top, 0, s); // the side of the raised tiles
  pen.filter = "none";
  pen.drawImage(top, 0, 0);
  pen.fillStyle = "rgb(255 255 255 / 0.6)";
  for (const [x, y] of rooms) if (!been(x, y - 1)) pen.fillRect(x * ROOM.w * s, y * ROOM.h * s, ROOM.w * s, Math.max(1, Math.round(s / 4)));

  for (const { room, kind } of marks) {
    const [x, y] = [(room[0] + 0.5) * ROOM.w * s, (room[1] + 0.5) * ROOM.h * s];
    if (kind === "teleporter") ring(pen, x, y, s);
    else if (kind === "target") question(pen, x, y, s);
    else trinket(pen, x, y, s, kind === "found", seen[roomNumber(room)] === "1", sprites);
  }
}

type Pen = CanvasRenderingContext2D;
/** Rows of points around a middle, with a dark rim so they stand out on any room. */
function points(pen: Pen, rows: readonly string[], x: number, y: number, s: number, colour: string) {
  const [w, h] = [rows[0]!.length, rows.length];
  const [x0, y0] = [Math.round(x - (w * s) / 2), Math.round(y - (h * s) / 2)];
  const each = (draw: (px: number, py: number) => void) => rows.forEach((row, py) => [...row].forEach((c, px) => c === "#" && draw(x0 + px * s, y0 + py * s)));
  pen.fillStyle = "#04060c";
  each((px, py) => pen.fillRect(px - s, py - s, 3 * s, 3 * s));
  pen.fillStyle = colour;
  each((px, py) => pen.fillRect(px, py, s, s));
}
const half = (s: number) => Math.max(1, Math.round(s / 2));
const ring = (pen: Pen, x: number, y: number, s: number) =>
  points(
    pen,
    ["  ######  ", " ##    ## ", "##  ##  ##", "#  ####  #", "#  ####  #", "##  ##  ##", " ##    ## ", "  ######  "],
    x,
    y,
    half(s),
    "rgb(171 255 252)",
  );
const question = (pen: Pen, x: number, y: number, s: number) =>
  points(pen, [" ##### ", "##   ##", "    ## ", "   ##  ", "   ##  ", "       ", "   ##  "], x, y, half(s), "rgb(150 158 172)");
function trinket(pen: Pen, x: number, y: number, s: number, found: boolean, been: boolean, sprites?: Picture) {
  const light = pen.createRadialGradient(x, y, 0, x, y, 9 * s);
  light.addColorStop(0, css(GOLD, found ? 0.6 : 0.35));
  light.addColorStop(1, css(GOLD, 0));
  pen.fillStyle = light;
  pen.fillRect(x - 9 * s, y - 9 * s, 18 * s, 18 * s);
  points(pen, spritePoints("trinket", sprites), x, y, half(s), css(found ? GOLD : been ? [196, 176, 70] : [150, 138, 76]));
}
/** The tower fills its column, so what marks a room there marks all of it. */
export const boxOf = (room: Room, s: number) =>
  room[0] === TOWER
    ? { left: room[0] * ROOM.w * s, top: 0, width: ROOM.w * s, height: PICTURE.h * s }
    : { left: room[0] * ROOM.w * s, top: room[1] * ROOM.h * s, width: ROOM.w * s, height: ROOM.h * s };
