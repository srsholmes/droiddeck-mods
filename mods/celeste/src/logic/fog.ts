import type { Box, Point } from "./view.ts";

/**
 * Which parts of a large room you have had on screen, for a map without hints. The room is cut into cells, 8 across and 4 down
 * to a screen, one bit each, kept as text with 6 cells to a letter. All of the game's 824 rooms seen in part come to about 23 KB per
 * save, and a room seen in full to one letter, so what is stored cannot grow beyond that.
 */
const CELL = { w: 40, h: 45 };
/** What the game shows at once. Some rooms count as 184 high and still do not scroll. */
const SCREEN = { w: 320, h: 180 };
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const WHOLE = "*";

type Room = Box & { n: string };

export const fitsScreen = (room: Box) => room.w <= SCREEN.w && room.h <= SCREEN.h + 4;

/** The cells seen before, and those on screen with you at `at`: the game keeps you in the middle, but never looks past the room's edge. */
export function look(seen: string | undefined, room: Box, at: Point): string {
  if (seen === WHOLE || fitsScreen(room)) return WHOLE;
  // Between two rooms or in a cutscene the place can be another room's.
  if (at.x < room.x - 40 || at.y < room.y - 40 || at.x > room.x + room.w + 40 || at.y > room.y + room.h + 40) return seen ?? "";
  const from = (you: number, start: number, size: number, view: number) => Math.max(0, Math.min(size - view, you - start - view / 2));
  const left = from(at.x, room.x, room.w, SCREEN.w);
  const top = from(at.y, room.y, room.h, SCREEN.h);
  const { across, down } = grid(room);
  const bits = read(seen, across * down);
  for (let y = 0; y < down; y++)
    for (let x = 0; x < across; x++) {
      // The last cell of a row or column can be cut off by the room's edge.
      const [cx, cy] = [(x * CELL.w + Math.min(room.w, (x + 1) * CELL.w)) / 2, (y * CELL.h + Math.min(room.h, (y + 1) * CELL.h)) / 2];
      if (cx >= left && cx <= left + SCREEN.w && cy >= top && cy <= top + SCREEN.h) bits[y * across + x] = true;
    }
  if (bits.every(Boolean)) return WHOLE;
  let text = "";
  for (let i = 0; i < bits.length; i += 6) text += LETTERS[bits.slice(i, i + 6).reduce((n, bit, k) => n | (Number(bit) << k), 0)];
  return text;
}

/** The seen parts of a room as boxes in the chapter's pixels, one for each run of cells in a row. */
export function parts(seen: string | undefined, room: Box): Box[] {
  if (seen === WHOLE || fitsScreen(room)) return [{ x: room.x, y: room.y, w: room.w, h: room.h }];
  if (!seen) return [];
  const { across, down } = grid(room);
  const bits = read(seen, across * down);
  const boxes: Box[] = [];
  for (let y = 0; y < down; y++)
    for (let x = 0; x < across; x++) {
      if (!bits[y * across + x]) continue;
      const first = x;
      while (x + 1 < across && bits[y * across + x + 1]) x++;
      const [left, top] = [first * CELL.w, y * CELL.h];
      boxes.push({ x: room.x + left, y: room.y + top, w: Math.min(room.w, (x + 1) * CELL.w) - left, h: Math.min(room.h, top + CELL.h) - top });
    }
  return boxes;
}

/** What of each room the map may show. Also what is on screen now, when nothing can be kept. */
export function revealed(
  rooms: readonly Room[],
  seen: ReadonlySet<string>,
  kept: Record<string, string>,
  now: { room: string; x?: number; y?: number } | undefined,
) {
  const open = new Map<string, Box[]>();
  for (const room of rooms) {
    if (!seen.has(room.n)) continue;
    const here = now?.room === room.n && now.x !== undefined && now.y !== undefined ? look(kept[room.n], room, { x: now.x, y: now.y }) : kept[room.n];
    const boxes = parts(here, room);
    if (boxes.length) open.set(room.n, boxes);
  }
  return open;
}

const grid = (room: Box) => ({ across: Math.ceil(room.w / CELL.w), down: Math.ceil(room.h / CELL.h) });
const read = (seen: string | undefined, count: number) =>
  Array.from({ length: count }, (_, i) => ((LETTERS.indexOf(seen?.[Math.floor(i / 6)] ?? "A") >> (i % 6)) & 1) === 1);
