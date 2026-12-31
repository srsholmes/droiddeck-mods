import { readStored, writeStored } from "@mods/kit";
import { roomNumber, TOWER, type Room } from "./ship-map.ts";

const KEY = "vvvvvv.names";
export type Names = Readonly<Record<string, string>>;

/** The tower has one name for its whole column. */
const key = (room: Room) => String(roomNumber(room[0] === TOWER ? [TOWER, 0] : room));

/** Names of rooms the player has been in, kept on the device. The page has no list of its own: they come from the game, one by one. */
export const readNames = (): Names =>
  readStored(KEY, (v) =>
    typeof v === "object" && v !== null && !Array.isArray(v)
      ? (Object.fromEntries(Object.entries(v).filter(([k, name]) => /^\d{1,3}$/.test(k) && typeof name === "string")) as Names)
      : undefined,
  ) ?? {};
export const nameOf = (names: Names, room: Room): string | undefined => names[key(room)];

/** The names with this one in it; the same object when nothing is new. */
export function remember(names: Names, room: Room, name: string): Names {
  if (names[key(room)] === name) return names;
  const next = { ...names, [key(room)]: name };
  writeStored(KEY, next);
  return next;
}
