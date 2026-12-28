import type { Found } from "../protocol.ts";

/**
 * Rooms you have been in, kept by the page: the game forgets them when a visit ends.
 * One shelf per save slot. If its play time goes backwards, another save sits there now, and the shelf is emptied.
 */
export interface Shelf {
  minutes: number;
  /** "chapter/side" -> rooms */
  rooms: Record<string, string[]>;
}

export function remember(shelf: Shelf | undefined, chapter: string, found: Found): Shelf {
  const same = shelf && found.fileMinutes >= shelf.minutes;
  const rooms = same ? shelf.rooms : {};
  // Where a berry was taken or a checkpoint reached, you have been, companion or not.
  const seen = [...found.rooms, ...found.checkpoints, ...found.berries.map(roomOf)];
  return { minutes: found.fileMinutes, rooms: { ...rooms, [chapter]: [...new Set([...(rooms[chapter] ?? []), ...seen])].sort() } };
}

/** "9b:12" -> "9b" */
export const roomOf = (berry: string) => berry.slice(0, berry.lastIndexOf(":"));

const key = (slot: number) => `celeste.rooms.${slot}`;

export function load(slot: number, from: Pick<Storage, "getItem">): Shelf | undefined {
  try {
    const shelf = JSON.parse(from.getItem(key(slot)) ?? "null") as Shelf | null;
    return shelf && typeof shelf.minutes === "number" && typeof shelf.rooms === "object" ? shelf : undefined;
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
