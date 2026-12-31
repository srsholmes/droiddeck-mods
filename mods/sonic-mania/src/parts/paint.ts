import { BLOCK, drawBlock, type Ground } from "../art/ground.ts";
import type { Piece } from "../art/pieces.ts";
import type { RingState } from "../logic/rings.ts";
import type { Point } from "../logic/follow.ts";
import { CELL, type Seen } from "../logic/seen.ts";

/** What is drawn on a map besides the ground. */
export interface Marked {
  rings: readonly (Point & { state: RingState })[];
  posts: readonly Point[];
  goals: readonly Point[];
}
export type Sprites = ReadonlyMap<string, HTMLCanvasElement>;
type Pen = CanvasRenderingContext2D;

export function toCanvas({ width, height, rgba }: Piece): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  canvas.getContext("2d")!.putImageData(new ImageData(rgba, width, height), 0, 0);
  return canvas;
}

/** The pieces ready for drawing, and "used": the giant ring without its gold. */
export function makeSprites(pieces: ReadonlyMap<string, Piece> | undefined): Sprites {
  const all = new Map([...(pieces ?? [])].map(([name, piece]) => [name, toCanvas(piece)]));
  const ring = pieces?.get("giant");
  if (ring) {
    const used = toCanvas(ring);
    const pen = used.getContext("2d")!;
    pen.clearRect(0, 0, ring.width, ring.height);
    pen.filter = "grayscale(1) brightness(0.6)";
    pen.drawImage(all.get("giant")!, 0, 0);
    all.set("used", used);
  }
  return all;
}

const MOST = 60;
/** Blocks made in one frame, some milliseconds each; the rest comes in the next ones, so the map keeps moving. */
const AT_ONCE = 1;

/** The squares of an act that were drawn lately. */
export class Blocks {
  private readonly kept = new Map<string, HTMLCanvasElement>();
  constructor(private readonly ground: Ground) {}
  /** Draws the part of the act from x, y on; true when something is still missing. */
  paint(pen: Pen, x: number, y: number, width: number, height: number, per: 1 | 2): boolean {
    const side = BLOCK * per;
    let made = 0;
    let missing = false;
    const last = (from: number, size: number, whole: number) => Math.min(Math.ceil(whole / side), Math.ceil((from + size * per) / side));
    for (let row = Math.max(0, Math.floor(y / side)); row < last(y, height, this.ground.height); row++)
      for (let column = Math.max(0, Math.floor(x / side)); column < last(x, width, this.ground.width); column++) {
        const key = `${per}:${column}:${row}`;
        let block = this.kept.get(key);
        if (!block) {
          if (made >= AT_ONCE) {
            missing = true;
            continue;
          }
          made++;
          block = toCanvas({ width: BLOCK, height: BLOCK, rgba: drawBlock(this.ground, column, row, per) });
        }
        this.kept.delete(key);
        this.kept.set(key, block); // the last one used is the last to go
        pen.drawImage(block, Math.round((column * side - x) / per), Math.round((row * side - y) / per));
      }
    for (const key of this.kept.keys()) {
      if (this.kept.size <= MOST) break;
      this.kept.delete(key);
    }
    return missing;
  }
}

export const DARK = "#0b0f2b";
/** Covers what was not seen. `scale`: points of the panel for a pixel of the act; `part`: the piece of the act that is shown. */
export function paintUnseen(pen: Pen, seen: Seen, part: { x: number; y: number; width: number; height: number }, to: Point, scale: number, colour = DARK) {
  pen.fillStyle = colour;
  const [top, bottom] = [Math.floor(part.y / CELL), Math.ceil((part.y + part.height) / CELL)];
  const [left, right] = [Math.floor(part.x / CELL), Math.ceil((part.x + part.width) / CELL)];
  const sx = (column: number) => Math.round(to.x + Math.max(0, Math.min(part.width, column * CELL - part.x)) * scale);
  const sy = (row: number) => Math.round(to.y + Math.max(0, Math.min(part.height, row * CELL - part.y)) * scale);
  for (let row = top; row < bottom; row++)
    for (let column = left; column < right; column++) {
      if (seen.cell(column, row)) continue;
      const from = column;
      while (column + 1 < right && !seen.cell(column + 1, row)) column++;
      pen.fillRect(sx(from), sy(row), sx(column + 1) - sx(from), sy(row + 1) - sy(row));
    }
}

/** Rings, posts and goals. `place` gives their point on the panel, `size` the points for one of a picture's own. */
export function paintThings(pen: Pen, sprites: Sprites, things: Marked, place: (p: Point) => Point, size: number) {
  const stamp = (name: string, p: Point, up: number, plain: (x: number, y: number) => void) => {
    const { x, y } = place(p);
    if (x < -99 || y < -199 || x > pen.canvas.width + 99 || y > pen.canvas.height + 199) return;
    const s = sprites.get(name);
    if (!s) return plain(x, y);
    pen.drawImage(s, Math.round(x - (s.width * size) / 2), Math.round(y - s.height * size * up), s.width * size, s.height * size);
  };
  for (const p of things.posts)
    stamp("post", p, 0.6, (x, y) => {
      pen.fillStyle = "#f4f4f0";
      pen.fillRect(x - 3, y - 20, 6, 40);
      disc(pen, x, y - 26, 10, "#28a0e0");
    });
  for (const p of things.goals)
    stamp("sign", p, 0.7, (x, y) => {
      pen.fillStyle = "#f08c18";
      pen.fillRect(x - 22, y - 24, 44, 26);
    });
  for (const r of things.rings) {
    pen.save();
    if (r.state === "unknown") pen.globalAlpha = 0.5;
    stamp(r.state === "used" ? "used" : "giant", r, 0.5, (x, y) => {
      pen.strokeStyle = r.state === "used" ? "#8b8b8b" : "#ffd21c";
      pen.lineWidth = 9;
      pen.beginPath();
      pen.arc(x, y, 24, 0, 7);
      pen.stroke();
    });
    pen.restore();
    if (r.state !== "used") continue;
    const { x, y } = place(r);
    pen.strokeStyle = "#f4f4f0";
    pen.lineWidth = 5;
    pen.beginPath();
    pen.moveTo(x - 24, y + 24);
    pen.lineTo(x + 24, y - 24);
    pen.stroke();
  }
}

function disc(pen: Pen, x: number, y: number, radius: number, colour: string) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, radius, 0, 7);
  pen.fill();
}

/** How far the pin of the player reaches from its point. */
export const PIN = 120;
/** The player: his head on a pin whose point is where he is. `up` false: the pin hangs down, where there is no room above. */
export function paintPlayer(pen: Pen, sprites: Sprites, who: number, { x, y }: Point, up = true) {
  const way = up ? 1 : -1;
  const point = (half: number, down: number, colour: string) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(x, y + down * way);
    pen.lineTo(x - half, y - 34 * way);
    pen.lineTo(x + half, y - 34 * way);
    pen.fill();
  };
  point(26, 5, "#0a0a10");
  const middle = y - 70 * way;
  disc(pen, x, middle, 48, "#0a0a10");
  disc(pen, x, middle, 42, "#f4f4f0");
  point(18, -4, "#f4f4f0");
  disc(pen, x, middle, 35, "#8fb4ff");
  const head = sprites.get(`head${who}`);
  if (head) pen.drawImage(head, Math.round(x - head.width), Math.round(middle - 2 - head.height), head.width * 2, head.height * 2);
  else disc(pen, x, middle, 22, "#3050a8");
}
