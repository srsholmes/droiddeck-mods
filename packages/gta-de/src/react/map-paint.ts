import type { MapFile, Piece } from "../files.ts";
import { levelScale, TILE, tileBox, type Tile } from "../logic/tiles.ts";

/** How a game's map is to look. Colours are CSS colours. */
export interface MapStyle {
  water: string;
  /** Pale wash along the coast. */
  shore: string;
  /** Outline of the land and of houses. */
  ink: string;
  /** Side of a house that lies in the shade. */
  shade: string;
  /** Colour of a material of the game's map, such as "MI_Green_01". Return undefined to keep the game's own. */
  colour: (material: string) => string | undefined;
  /** Materials drawn standing up, as houses. */
  houses: ReadonlySet<string>;
  /** Materials drawn with an ink line on both sides, as streets. */
  streets: ReadonlySet<string>;
}

const MARGIN = 14;

/**
 * Lower things first, but streets always over the ground and houses over the streets: by height alone, lawns of
 * whole quarters would hide their streets.
 */
const rank = (style: MapStyle, material = "") => (style.houses.has(material) ? 2 : style.streets.has(material) ? 1 : 0);

/** Draws one tile from the game's own map pieces. */
export function paintTile(map: MapFile, style: MapStyle, tile: Tile): HTMLCanvasElement {
  const size = TILE + 2 * MARGIN;
  const land = layer(size);
  const scale = levelScale(tile.level);
  const [west, , , north] = tileBox(tile);
  const edge = MARGIN / scale;
  const [x0, y1] = [(west - edge) * 10, (north + edge) * 10];
  const [x1, y0] = [x0 + (size / scale) * 10, y1 - (size / scale) * 10];
  const k = scale / 10;
  const runs = map.pieces
    .filter(({ box }) => box[0] < x1 && box[2] > x0 && box[1] < y1 && box[3] > y0)
    .flatMap((piece) => piece.runs.map((run) => ({ piece, run })))
    .map((r) => ({ ...r, rank: rank(style, map.colours[r.run.colour]?.name) }))
    .sort((a, b) => a.rank - b.rank || a.run.level - b.run.level || a.run.colour - b.run.colour);
  const g = land.getContext("2d", { willReadFrequently: true })!;
  for (let i = 0; i < runs.length;) {
    // everything of one material at one height at once, so a street has no line where two pieces meet
    const { colour: of, level } = runs[i]!.run;
    const colour = map.colours[of];
    const name = colour?.name ?? "";
    let any = false;
    g.beginPath();
    for (; i < runs.length && runs[i]!.run.colour === of && runs[i]!.run.level === level; i++)
      any = trace(g, runs[i]!.piece, runs[i]!.run.corners, x0, y0, x1, y1, k) || any;
    if (!any) continue;
    if (style.houses.has(name) && scale >= 0.5) {
      const up = Math.min(5, 2.2 * scale + 0.6);
      g.save();
      g.translate(up, up);
      g.fillStyle = style.shade;
      g.fill();
      g.restore();
    }
    if (style.streets.has(name)) {
      g.lineJoin = "round";
      g.lineWidth = Math.max(1.2, Math.min(7, 6 * scale));
      g.strokeStyle = style.ink;
      g.stroke();
    }
    g.fillStyle = style.colour(name) ?? colour?.css ?? style.shade;
    g.fill();
  }
  // the coast: the land's shape as a wash and as an ink line, both under the land itself
  const shape = tinted(land, style.ink);
  const wash = tinted(land, style.shore);
  const out = document.createElement("canvas");
  out.width = out.height = TILE;
  const o = out.getContext("2d", { willReadFrequently: true })!;
  o.fillStyle = style.water;
  o.fillRect(0, 0, TILE, TILE);
  ring(o, wash, MARGIN - 2, 0.35);
  ring(o, wash, 7, 0.6);
  ring(o, shape, scale < 0.5 ? 1.4 : 2.2, 1);
  o.drawImage(land, -MARGIN, -MARGIN);
  return out;
}

function trace(g: CanvasRenderingContext2D, piece: Piece, c: Uint16Array | Uint32Array, x0: number, y0: number, x1: number, y1: number, k: number): boolean {
  const p = piece.points;
  let any = false;
  for (let i = 0; i < c.length; i += 3) {
    const [a, b, d] = [c[i]! * 2, c[i + 1]! * 2, c[i + 2]! * 2];
    const [ax, ay, bx, by, dx, dy] = [p[a]!, p[a + 1]!, p[b]!, p[b + 1]!, p[d]!, p[d + 1]!];
    if ((ax < x0 && bx < x0 && dx < x0) || (ax > x1 && bx > x1 && dx > x1) || (ay < y0 && by < y0 && dy < y0) || (ay > y1 && by > y1 && dy > y1)) continue;
    // all the same way round, or neighbours would cancel each other out
    const turned = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay) < 0;
    g.moveTo((ax - x0) * k, (y1 - ay) * k);
    if (turned) (g.lineTo((dx - x0) * k, (y1 - dy) * k), g.lineTo((bx - x0) * k, (y1 - by) * k));
    else (g.lineTo((bx - x0) * k, (y1 - by) * k), g.lineTo((dx - x0) * k, (y1 - dy) * k));
    g.closePath();
    any = true;
  }
  return any;
}
function layer(size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}
function tinted(from: HTMLCanvasElement, colour: string): HTMLCanvasElement {
  const c = layer(from.width);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(from, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = colour;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
/** The shape widened by r pixels. */
function ring(o: CanvasRenderingContext2D, shape: HTMLCanvasElement, r: number, alpha: number) {
  const wide = layer(shape.width);
  const g = wide.getContext("2d", { willReadFrequently: true })!;
  for (let a = 0; a < 12; a++) g.drawImage(shape, Math.cos((a * Math.PI) / 6) * r, Math.sin((a * Math.PI) / 6) * r);
  o.globalAlpha = alpha;
  o.drawImage(wide, -MARGIN, -MARGIN);
  o.globalAlpha = 1;
}
