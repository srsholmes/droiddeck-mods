import { expect, test } from "vitest";
import { deathsIn, marksOn, roomNumber, roomTouched, sameRoom, worstRooms, type Room, type ShipMap } from "./ship-map.ts";

const map = (been: Room[], shows: Partial<ShipMap["shows"]> = {}): ShipMap => ({
  seen: Array.from({ length: 400 }, (_, n) => (been.some((r) => roomNumber(r) === n) ? "1" : "0")).join(""),
  teleporters: [
    [4, 15],
    [12, 9],
  ],
  trinkets: [
    [15, 13],
    [6, 3],
  ],
  shows: { teleporters: false, targets: false, trinkets: false, ...shows },
});
const kinds = (m: ShipMap, found: number[], hints = false) => marksOn(m, found, hints).map((x) => `${x.kind} ${x.room}`);

test("teleporters show only as far as the game shows them", () => {
  const been: Room[] = [[4, 15]];
  expect(kinds(map(been), [])).toEqual([]);
  expect(kinds(map(been, { teleporters: true }), [])).toEqual(["teleporter 4,15"]);
  expect(kinds(map(been, { teleporters: true, targets: true }), [])).toEqual(["teleporter 4,15", "target 12,9"]);
});
test("trinkets not found are a hint, until the game shows them itself; found ones stay", () => {
  expect(kinds(map([]), [1])).toEqual(["found 6,3"]);
  expect(kinds(map([]), [1], true)).toEqual(["found 6,3", "trinket 15,13"]);
  expect(kinds(map([], { trinkets: true }), [1])).toEqual(["found 6,3", "trinket 15,13"]);
});
test("a touch takes the nearest visited room, also a little beside it", () => {
  const m = map([
    [3, 3],
    [5, 3],
  ]);
  expect(roomTouched(m, 3.5, 3.5)).toEqual([3, 3]);
  expect(roomTouched(m, 4.9, 3.2)).toEqual([5, 3]);
  expect(roomTouched(m, 3.5, 4.8)).toEqual([3, 3]);
  expect(roomTouched(m, 12, 12)).toBeUndefined();
});
test("the tower is one room", () => {
  expect(sameRoom([9, 3], [9, 17])).toBe(true);
  expect(sameRoom([8, 3], [8, 17])).toBe(false);
  expect(sameRoom(undefined, undefined)).toBe(false);
  const rooms = [
    [roomNumber([9, 3]), 4],
    [roomNumber([9, 17]), 3],
    [roomNumber([2, 2]), 5],
  ] as const;
  expect(deathsIn(rooms, [9, 0])).toBe(7);
  expect(deathsIn(rooms, [1, 1])).toBe(0);
  expect(worstRooms(rooms, 2)).toEqual([
    { room: [9, 0], deaths: 7 },
    { room: [2, 2], deaths: 5 },
  ]);
});
