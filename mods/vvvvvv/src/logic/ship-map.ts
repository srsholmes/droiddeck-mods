import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export type ShipMap = TopicData<typeof protocol, "map">;
export type Room = readonly [column: number, row: number];

/** The map is 20 by 20 rooms, each 12 by 9 points in the game's picture of it. */
export const SIDE = 20;
export const ROOM = { w: 12, h: 9 };
export const PICTURE = { w: SIDE * ROOM.w, h: SIDE * ROOM.h };
/** The tower: one room that fills this whole column. */
export const TOWER = 9;

export const roomNumber = ([x, y]: Room): number => y * SIDE + x;
export const roomAt = (n: number): Room => [n % SIDE, Math.floor(n / SIDE)];
export const sameRoom = (a: Room | undefined, b: Room | undefined): boolean =>
  a !== undefined && b !== undefined && a[0] === b[0] && (a[1] === b[1] || a[0] === TOWER);
export const wasThere = (map: ShipMap, room: Room): boolean => map.seen[roomNumber(room)] === "1";

/** teleporter: reached. target: the game's question mark for one that is not. trinket: not found yet. found: where you got one. */
export interface Mark {
  room: Room;
  kind: "teleporter" | "target" | "trinket" | "found";
}

/**
 * What lies on the map. Teleporters and trinkets not found show when the game itself draws them on its map; `hints` adds the
 * trinkets before that. Trinkets already found stay where they were.
 */
export function marksOn(map: ShipMap, found: readonly number[], hints: boolean): Mark[] {
  const ports = map.teleporters.flatMap((room): Mark[] => {
    if (wasThere(map, room)) return map.shows.teleporters ? [{ room, kind: "teleporter" }] : [];
    return map.shows.targets ? [{ room, kind: "target" }] : [];
  });
  const coins = map.trinkets.flatMap((room, i): Mark[] => {
    if (found.includes(i)) return [{ room, kind: "found" }];
    return hints || map.shows.trinkets ? [{ room, kind: "trinket" }] : [];
  });
  // what is still to do lies on top
  const first = (kind: Mark["kind"]) => (kind === "found" ? 0 : 1);
  return [...ports, ...coins.sort((a, b) => first(a.kind) - first(b.kind))];
}

/** The visited room nearest to a touch, given in rooms from the map's corner; none when the touch is far from all. */
export function roomTouched(map: ShipMap, x: number, y: number): Room | undefined {
  let best: { room: Room; far: number } | undefined;
  for (let n = 0; n < map.seen.length; n++) {
    if (map.seen[n] !== "1") continue;
    const room = roomAt(n);
    const far = Math.hypot(Math.max(0, Math.abs(x - room[0] - 0.5) - 0.5), Math.max(0, Math.abs(y - room[1] - 0.5) - 0.5));
    if (far <= 1 && (!best || far < best.far)) best = { room, far };
  }
  return best?.room;
}

/** Deaths in a room since the save was loaded. The tower's are counted by the row the player came in by. */
export function deathsIn(rooms: readonly (readonly [number, number])[], room: Room): number {
  return rooms.filter(([n]) => sameRoom(roomAt(n), room)).reduce((sum, [, deaths]) => sum + deaths, 0);
}
/** The rooms with the most deaths, worst first. */
export function worstRooms(rooms: readonly (readonly [number, number])[], most: number): { room: Room; deaths: number }[] {
  const sums = new Map<number, number>();
  for (const [n, deaths] of rooms) {
    const [x] = roomAt(n);
    const key = x === TOWER ? TOWER : n;
    sums.set(key, (sums.get(key) ?? 0) + deaths);
  }
  return [...sums]
    .map(([n, deaths]) => ({ room: roomAt(n), deaths }))
    .sort((a, b) => b.deaths - a.deaths)
    .slice(0, most);
}
