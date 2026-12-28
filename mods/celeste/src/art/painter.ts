import { LANDMARKS, type ChapterArt, type Gallery, type Picture } from "./gallery.ts";
import type { Decal, MapRoom, Thing } from "./map-file.ts";
import { pickTile, type Look } from "./tiles.ts";

/** Side of one painted square, in game pixels. Small enough that a room of 16 million pixels costs only what is on screen. */
export const SQUARE = 256;
const MOST_SQUARES = 72; // 256 KB each
const TILE = 8;

/** Drawn as solid wall, always: they hide secrets, and the map must not tell. */
const HIDING = new Set(["fakeWall", "coverupWall", "fakeBlock", "exitBlock", "conditionBlock"]);
const BLOCKS = new Set([...HIDING, "fallingBlock", "dashBlock", "crumbleWallOnRumble"]);

/** The room's walls with the false ones in place. */
function closed(room: MapRoom): string[][] {
  const rows = Array.from({ length: Math.ceil(room.h / TILE) }, (_, y) => [...(room.solids[y] ?? "")]);
  const across = Math.ceil(room.w / TILE);
  for (const t of room.things) {
    if (!HIDING.has(t.name)) continue;
    const [x0, y0] = [Math.floor(t.x / TILE), Math.floor(t.y / TILE)];
    for (let y = Math.max(0, y0); y < Math.min(rows.length, y0 + Math.ceil(t.h / TILE)); y++)
      for (let x = Math.max(0, x0); x < Math.min(across, x0 + Math.ceil(t.w / TILE)); x++) rows[y]![x] = tileOf(t);
  }
  return rows;
}
const tileOf = (t: Thing) => String(t.has["tiletype"] ?? t.has["tileType"] ?? "3");

const dice = (x: number, y: number) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export class Painter {
  private readonly squares = new Map<string, HTMLCanvasElement>();
  private readonly small = new Map<string, HTMLCanvasElement>();
  private readonly colours = new Map<string, readonly [number, number, number] | null>();
  private readonly near = new Map<string, MapRoom[]>();

  constructor(
    private readonly art: ChapterArt,
    private readonly gallery: Gallery,
  ) {}

  room(name: string) {
    return this.art.map.rooms.get(name);
  }

  /** A square of a room, painted once and kept while it is in use. */
  square(room: MapRoom, cx: number, cy: number): HTMLCanvasElement {
    const key = `${room.name}|${cx}|${cy}`;
    let canvas = this.squares.get(key);
    if (canvas) this.squares.delete(key);
    else canvas = this.paint(room, cx * SQUARE, cy * SQUARE);
    this.squares.set(key, canvas); // last in, last out
    if (this.squares.size > MOST_SQUARES) this.squares.delete(this.squares.keys().next().value!);
    return canvas;
  }

  /** The whole room at one pixel per tile, for the map of the whole chapter. */
  overview(room: MapRoom): HTMLCanvasElement {
    let canvas = this.small.get(room.name);
    if (canvas) return canvas;
    canvas = document.createElement("canvas");
    const w = (canvas.width = Math.ceil(room.w / TILE));
    const h = (canvas.height = Math.ceil(room.h / TILE));
    const image = new ImageData(w, h);
    const front = closed(room);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const wall = this.colour(this.art.front.get(front[y]?.[x] ?? "0")?.sheet);
        const back = wall ? undefined : this.colour(this.art.back.get(room.back[y]?.[x] ?? "0")?.sheet);
        const c = wall ?? back;
        const at = (y * w + x) * 4;
        if (c) {
          // Edges of the ground catch the light, as in the tiles themselves.
          const edge = wall && (front[y - 1]?.[x] ?? "0") === "0" && y > 0 ? 1.8 : wall ? 1.25 : 0.55;
          image.data.set([c[0] * edge, c[1] * edge, c[2] * edge, 255], at);
        } else image.data.set([14, 18, 36, 235], at);
      }
    canvas.getContext("2d")!.putImageData(image, 0, 0);
    this.small.set(room.name, canvas);
    return canvas;
  }

  private colour(sheet: string | undefined) {
    if (!sheet) return undefined;
    let c = this.colours.get(sheet);
    if (c === undefined) {
      const p = this.gallery.get(sheet);
      c = null;
      if (p) {
        const data = p.canvas.getContext("2d")!.getImageData(0, 0, Math.min(32, p.canvas.width), Math.min(32, p.canvas.height)).data;
        let [r, g, b, n] = [0, 0, 0, 0];
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3]! < 128) continue;
          r += data[i]!;
          g += data[i + 1]!;
          b += data[i + 2]!;
          n++;
        }
        if (n) c = [r / n, g / n, b / n];
      }
      this.colours.set(sheet, c);
    }
    return c ?? undefined;
  }

  /** Tiles at the edge of a room look at the room next door; where there is none, the edge goes on. */
  private look(room: MapRoom, layer: "solids" | "back", x: number, y: number): string {
    const inside = (r: MapRoom, tx: number, ty: number) => r[layer][ty]?.[tx] ?? "0";
    const w = Math.ceil(room.w / TILE);
    const h = Math.ceil(room.h / TILE);
    if (x >= 0 && y >= 0 && x < w && y < h) return inside(room, x, y);
    const px = room.x + x * TILE + 4;
    const py = room.y + y * TILE + 4;
    const other = this.neighbours(room).find((r) => px >= r.x && py >= r.y && px < r.x + r.w && py < r.y + r.h);
    if (other) return inside(other, Math.floor((px - other.x) / TILE), Math.floor((py - other.y) / TILE));
    return inside(room, Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y)));
  }
  private neighbours(room: MapRoom) {
    let list = this.near.get(room.name);
    if (!list) {
      list = [...this.art.map.rooms.values()].filter(
        (r) => r !== room && r.x < room.x + room.w + 32 && r.y < room.y + room.h + 32 && r.x + r.w > room.x - 32 && r.y + r.h > room.y - 32,
      );
      this.near.set(room.name, list);
    }
    return list;
  }

  private paint(room: MapRoom, left: number, top: number): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(SQUARE, room.w - left);
    canvas.height = Math.min(SQUARE, room.h - top);
    const to = canvas.getContext("2d")!;
    to.fillStyle = "rgb(13 17 34 / 0.62)";
    to.fillRect(0, 0, canvas.width, canvas.height);
    to.translate(-left, -top);
    const box = { left, top, right: left + canvas.width, bottom: top + canvas.height };
    this.tiles(to, room, "back", box);
    this.scenery(to, room.backScenery, box);
    // What lies behind is darker, so that ground and way stand out.
    to.fillStyle = "rgb(8 11 26 / 0.38)";
    to.globalCompositeOperation = "source-atop";
    to.fillRect(left, top, canvas.width, canvas.height);
    to.globalCompositeOperation = "source-over";
    for (const d of room.backDecals) this.decal(to, d, box);
    for (const t of room.things) this.thing(to, room, t, box);
    this.tiles(to, room, "solids", box);
    this.scenery(to, room.frontScenery, box);
    for (const t of room.things) if (BLOCKS.has(t.name)) this.block(to, room, t, box);
    for (const d of room.frontDecals) this.decal(to, d, box);
    return canvas;
  }

  private tiles(to: CanvasRenderingContext2D, room: MapRoom, layer: "solids" | "back", box: Box) {
    const kinds = layer === "solids" ? this.art.front : this.art.back;
    for (let y = Math.floor(box.top / TILE); y * TILE < box.bottom; y++)
      for (let x = Math.floor(box.left / TILE); x * TILE < box.right; x++) {
        const id = room[layer][y]?.[x] ?? "0";
        if (id === "0") continue;
        this.tile(to, kinds, (dx, dy) => (dx || dy ? this.look(room, layer, x + dx, y + dy) : id), x, y);
      }
  }

  private tile(to: CanvasRenderingContext2D, kinds: ChapterArt["front"], look: Look, x: number, y: number) {
    const chosen = pickTile(kinds, look, dice(x, y));
    const sheet = chosen && this.gallery.get(chosen.sheet);
    if (sheet) cut(to, sheet, chosen.cell[0] * TILE, chosen.cell[1] * TILE, x * TILE, y * TILE);
  }

  private scenery(to: CanvasRenderingContext2D, rows: number[][], box: Box) {
    const sheet = this.gallery.get("tilesets/scenery");
    if (!sheet) return;
    const across = Math.floor(sheet.w / TILE);
    for (let y = Math.floor(box.top / TILE); y * TILE < box.bottom && y < rows.length; y++)
      for (let x = Math.floor(box.left / TILE); x * TILE < box.right; x++) {
        const n = rows[y]?.[x] ?? -1;
        if (n >= 0) cut(to, sheet, (n % across) * TILE, Math.floor(n / across) * TILE, x * TILE, y * TILE);
      }
  }

  private decal(to: CanvasRenderingContext2D, d: Decal, box: Box) {
    const p = this.gallery.get(d.picture);
    if (!p) return;
    const w = p.w * Math.abs(d.scaleX);
    const h = p.h * Math.abs(d.scaleY);
    if (d.x + w < box.left || d.x - w > box.right || d.y + h < box.top || d.y - h > box.bottom) return;
    to.save();
    to.imageSmoothingEnabled = false;
    to.translate(Math.round(d.x), Math.round(d.y));
    to.scale(d.scaleX, d.scaleY);
    to.drawImage(p.canvas, p.left - Math.floor(p.w / 2), p.top - Math.floor(p.h / 2));
    to.restore();
  }

  private thing(to: CanvasRenderingContext2D, room: MapRoom, t: Thing, box: Box) {
    if (t.x + Math.max(t.w, 32) < box.left || t.x - 32 > box.right || t.y + Math.max(t.h, 32) < box.top || t.y - 32 > box.bottom) return;
    const side = /^spikes(Up|Down|Left|Right)$/.exec(t.name)?.[1]?.toLowerCase();
    if (side) return this.spikes(to, t, side);
    if (t.name === "jumpThru") return this.plank(to, room, t);
    if (t.name === "dreamBlock") {
      to.fillStyle = "#0a0614";
      to.fillRect(t.x, t.y, t.w, t.h);
      const stars = ["#ffef11", "#ff00d0", "#08a310", "#5fcde4", "#7fb25e", "#e0564c"];
      for (let i = 0; i < (t.w * t.h) / 90; i++) {
        to.fillStyle = stars[i % stars.length]!;
        to.fillRect(t.x + 2 + Math.floor(dice(i, t.x) * (t.w - 4)), t.y + 2 + Math.floor(dice(t.y, i) * (t.h - 4)), 1, 1);
      }
      to.strokeStyle = "#fff";
      to.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
      return;
    }
    const p = this.gallery.get(LANDMARKS[t.name] ?? "");
    if (!p) return;
    const up = t.name === "spring" ? p.h : p.h / 2;
    to.drawImage(p.canvas, Math.round(t.x - p.w / 2) + p.left, Math.round(t.y - up) + p.top);
  }

  private spikes(to: CanvasRenderingContext2D, t: Thing, side: string) {
    const own = typeof t.has["type"] === "string" && t.has["type"] !== "default" ? t.has["type"].toLowerCase() : this.spikeSet;
    const flat = side === "up" || side === "down";
    for (let i = 0; i < (flat ? t.w : t.h) / TILE; i++) {
      const pick = `danger/spikes/${own}_${side}0`;
      const p =
        this.gallery.get(`${pick}${Math.floor(dice(t.x + i, t.y) * 3)}`) ?? this.gallery.get(`${pick}0`) ?? this.gallery.get(`danger/spikes/default_${side}00`);
      if (!p) return;
      const x = side === "left" ? t.x - p.w + 1 : side === "right" ? t.x - 1 : t.x + i * TILE + 4 - p.w / 2;
      const y = side === "up" ? t.y - p.h + 1 : side === "down" ? t.y - 1 : t.y + i * TILE + 4 - p.h / 2;
      to.drawImage(p.canvas, Math.floor(x) + p.left, Math.floor(y) + p.top);
    }
  }
  spikeSet = "default";

  private plank(to: CanvasRenderingContext2D, room: MapRoom, t: Thing) {
    const kind = typeof t.has["texture"] === "string" && t.has["texture"] !== "default" ? t.has["texture"].toLowerCase() : "wood";
    const p = this.gallery.get(`objects/jumpthru/${kind}`) ?? this.gallery.get("objects/jumpthru/wood");
    if (!p) return;
    const across = Math.floor(p.w / TILE);
    const count = Math.floor(t.w / TILE);
    const wall = (dx: number) => this.look(room, "solids", Math.floor(t.x / TILE) + dx, Math.floor(t.y / TILE)) !== "0";
    for (let i = 0; i < count; i++) {
      const column = i === 0 ? 0 : i === count - 1 ? across - 1 : 1 + Math.floor(dice(i, t.x) * (across - 2));
      const open = i === 0 ? !wall(-1) : i === count - 1 ? !wall(count) : dice(t.y, i) < 0.5;
      cut(to, p, column * TILE, open ? TILE : 0, t.x + i * TILE, t.y);
    }
  }

  private block(to: CanvasRenderingContext2D, room: MapRoom, t: Thing, box: Box) {
    if (t.x + t.w < box.left || t.x > box.right || t.y + t.h < box.top || t.y > box.bottom) return;
    const id = tileOf(t);
    const [x0, y0] = [Math.floor(t.x / TILE), Math.floor(t.y / TILE)];
    const [w, h] = [Math.ceil(t.w / TILE), Math.ceil(t.h / TILE)];
    const blends = HIDING.has(t.name);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const look: Look = (dx, dy) => {
          const [ax, ay] = [x + dx, y + dy];
          if (ax >= 0 && ay >= 0 && ax < w && ay < h) return id;
          return blends ? this.look(room, "solids", x0 + ax, y0 + ay) : "0";
        };
        this.tile(to, this.art.front, look, x0 + x, y0 + y);
      }
  }
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One 8 x 8 tile out of a sheet whose empty edges were left out. */
function cut(to: CanvasRenderingContext2D, p: Picture, sx: number, sy: number, x: number, y: number) {
  to.drawImage(p.canvas, sx - p.left, sy - p.top, TILE, TILE, x, y, TILE, TILE);
}
