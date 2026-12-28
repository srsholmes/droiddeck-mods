import type { Found } from "../protocol.ts";

/** Rooms you have been in, kept by the page: the game forgets them when a visit ends. One shelf per save slot. */
export interface Shelf {
  minutes: number;
  /** "chapter/side" -> rooms */
  rooms: Record<string, string[]>;
  /** "chapter/side" -> checkpoints the save had */
  checkpoints: Record<string, string[]>;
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
  const old: Pick<Shelf, "rooms" | "checkpoints"> = shelf && !another(shelf, found) ? shelf : { rooms: {}, checkpoints: {} };
  // Where a berry was taken or a checkpoint reached, you have been, companion or not.
  const seen = [...found.rooms, ...found.checkpoints, ...found.berries.map(roomOf)];
  // The Summit's credits play in cutscene rooms of its map. Shelves from before 0.1.2 may hold them.
  const rooms = [...(old.rooms[place] ?? []), ...seen].filter((room) => !room.startsWith("credits-"));
  return {
    minutes: found.fileMinutes,
    rooms: { ...old.rooms, [place]: [...new Set(rooms)].sort() },
    checkpoints: { ...old.checkpoints, [place]: found.checkpoints },
  };
}

/** "9b:12" -> "9b" */
export const roomOf = (berry: string) => berry.slice(0, berry.lastIndexOf(":"));

const key = (slot: number) => `celeste.rooms.${slot}`;

export function load(slot: number, from: Pick<Storage, "getItem">): Shelf | undefined {
  try {
    const shelf = JSON.parse(from.getItem(key(slot)) ?? "null") as Shelf | null;
    return shelf && typeof shelf.minutes === "number" && shelf.rooms && shelf.checkpoints ? shelf : undefined;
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
