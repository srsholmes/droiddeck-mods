import type { Chapter, Found, Now } from "../protocol.ts";
import { fitsScreen, look, WHOLE } from "./fog.ts";

/** Rooms you have been in, kept by the page: the game forgets them when a visit ends. One shelf per save slot. */
export interface Shelf {
  minutes: number;
  /** "chapter/side" -> rooms */
  rooms: Record<string, string[]>;
  /** "chapter/side" -> checkpoints the save had */
  checkpoints: Record<string, string[]>;
  /** "chapter/side" -> room -> which parts of a large room you have seen: fog.ts. Nothing for rooms of one screen. */
  parts: Record<string, Record<string, string>>;
}

export const placeOf = (at: { chapter: number; side: number }) => `${at.chapter}/${at.side}`;

/**
 * Another save sits in the slot now. Less play time alone does not prove it: the game counts on while you play but writes the file
 * only now and then, so a killed game comes back some minutes younger. A reached checkpoint is written at once and never lost.
 */
function another(shelf: Shelf, found: Found): boolean {
  const had = shelf.checkpoints[placeOf(found)] ?? [];
  return (found.fileMinutes === 0 && shelf.minutes > 0) || had.some((room) => !found.checkpoints.includes(room));
}

export function remember(shelf: Shelf | undefined, found: Found): Shelf {
  const place = placeOf(found);
  const old: Omit<Shelf, "minutes"> = shelf && !another(shelf, found) ? shelf : { rooms: {}, checkpoints: {}, parts: {} };
  // Where a berry was taken or a checkpoint reached, you have been, companion or not.
  const seen = [...found.rooms, ...found.checkpoints, ...found.berries.map(roomOf)];
  // The Summit's credits play in cutscene rooms of its map. Shelves from before 0.1.2 may hold them.
  const rooms = [...(old.rooms[place] ?? []), ...seen].filter((room) => !room.startsWith("credits-"));
  return {
    minutes: found.fileMinutes,
    rooms: { ...old.rooms, [place]: [...new Set(rooms)].sort() },
    checkpoints: { ...old.checkpoints, [place]: found.checkpoints },
    parts: old.parts,
  };
}

/** Adds what was on screen with you where you are now, and where you took each berry. The same shelf when all of that was known. */
export function explore(shelf: Shelf, chapter: Chapter, found: Found, now: Now | undefined): Shelf {
  const place = placeOf(found);
  const known = shelf.parts[place] ?? {};
  const next = { ...known };
  const add = (name: string, x: number, y: number) => {
    const room = chapter.rooms.find((r) => r.n === name);
    if (room && !fitsScreen(room)) next[name] = look(next[name], room, { x, y });
  };
  const have = new Set(found.berries);
  for (const berry of chapter.sections.flatMap((s) => s.berries)) if (have.has(berry.id)) add(berry.room, berry.x, berry.y);
  if (now?.x !== undefined && now.y !== undefined) add(now.room, now.x, now.y);
  return Object.keys(next).every((room) => next[room] === known[room]) ? shelf : { ...shelf, parts: { ...shelf.parts, [place]: next } };
}

/** "9b:12" -> "9b" */
export const roomOf = (berry: string) => berry.slice(0, berry.lastIndexOf(":"));

/** Shelves from before parts were kept do not say what you saw of a room: they stay as they were shown then. */
const whole = (rooms: Shelf["rooms"]): Shelf["parts"] =>
  Object.fromEntries(Object.entries(rooms).map(([place, names]) => [place, Object.fromEntries(names.map((n) => [n, WHOLE]))]));

const key = (slot: number) => `celeste.rooms.${slot}`;

export function load(slot: number, from: Pick<Storage, "getItem">): Shelf | undefined {
  try {
    const shelf = JSON.parse(from.getItem(key(slot)) ?? "null") as (Omit<Shelf, "parts"> & Partial<Shelf>) | null;
    if (!shelf || typeof shelf.minutes !== "number" || !shelf.rooms || !shelf.checkpoints) return undefined;
    return { ...shelf, parts: shelf.parts ?? whole(shelf.rooms) };
  } catch {
    return undefined;
  }
}
export function save(slot: number, shelf: Shelf, to: Pick<Storage, "setItem">) {
  try {
    to.setItem(key(slot), JSON.stringify(shelf));
  } catch {
    // Not kept: the map starts with this visit's rooms next time.
  }
}
