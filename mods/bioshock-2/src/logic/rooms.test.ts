import { expect, test } from "vitest";
import { boxOf, floorOf, mapFile, roomOf, viewOf, type Rooms } from "./rooms.ts";

const square = (x: number, y: number, size: number) => `M${x} ${y}L${x + size} ${y}Q${x + size} ${y + size} ${x + size} ${y + size}L${x} ${y + size}Z`;
const rooms: Rooms = new Map([
  ["pier", roomOf([{ d: square(0, 0, 100) }])!],
  ["boathall2", roomOf([{ d: square(100, 50, 300) }])!],
  ["cellar", roomOf([{ d: square(-50, 0, 60) }])!],
]);

test("the box round a path", () => {
  expect(boxOf("M-1.5 2L10 2.5Q12 -3 4 5Z")).toEqual({ x: -1.5, y: -3, width: 13.5, height: 8 });
  expect(boxOf("")).toEqual({ x: 0, y: 0, width: 0, height: 0 });
});
test("a room is its largest drawing, and a dot is none", () => {
  expect(roomOf([{ d: square(0, 0, 1) }, { d: square(5, 5, 50) }, { d: square(0, 0, 20) }])).toMatchObject({ x: 5, width: 50 });
  expect(roomOf([{ d: square(0, 0, 1) }])).toBeUndefined();
});
test("only what was seen is drawn, the room the player is in last, whatever its capitals", () => {
  const view = viewOf(
    rooms,
    [
      { id: "BoatHall2", floor: 0 },
      { id: "Pier", floor: 0 },
      { id: "Unknown", floor: 0 },
    ],
    "boathall2",
  )!;
  expect(view.rooms.map((r) => [r.id, r.here])).toEqual([
    ["Pier", false],
    ["BoatHall2", true],
  ]);
  expect(view.box).toEqual({ x: 0, y: 0, width: 400, height: 350 });
});
test("the floor is the player's, until another one with rooms is chosen", () => {
  const seen = [
    { id: "Pier", floor: 1 },
    { id: "BoatHall2", floor: 1 },
    { id: "Cellar", floor: 0 },
  ];
  expect(viewOf(rooms, seen, "Pier")).toMatchObject({ floor: 1, floors: [0, 1] });
  const below = viewOf(rooms, seen, "Pier", 0)!;
  expect(below.floor).toBe(0);
  expect(below.rooms.find((r) => r.id === "Cellar")!.below).toBe(false);
  expect(below.rooms.find((r) => r.id === "Pier")!.below).toBe(true);
  expect(viewOf(rooms, seen, "Pier", 7)!.floor).toBe(1);
});
test("the player's floor, also in a room without a drawing", () => {
  const seen = [
    { id: "Pier", floor: 0 },
    { id: "Unknown", floor: 1 },
    { id: "Cellar", floor: 1 },
  ];
  expect(floorOf(seen, "unknown")).toBe(1);
  expect(floorOf(seen, undefined)).toBeUndefined();
  expect(viewOf(rooms, seen, "Unknown", 1)!.floor).toBe(1);
});
test("one small room is not blown up, and a map without the rooms is none", () => {
  expect(viewOf(rooms, [{ id: "Cellar", floor: 0 }], undefined)!.box).toEqual({ x: -130, y: -80, width: 220, height: 220 });
  expect(viewOf(rooms, [{ id: "Elsewhere", floor: 0 }], "Elsewhere")).toBeUndefined();
});
test("the file of a map", () => {
  expect(mapFile("Prelude-2")).toBe("maps_Prelude2.swf");
  // the game says RedLight, its file is maps_Redlight.swf, and the Thor tells them apart
  expect(mapFile("RedLight")).toBe("maps_Redlight.swf");
  expect(mapFile("Gallery")).toBe("maps_Gallery.swf");
  expect(mapFile("welcomeback")).toBe("maps_WelcomeBack.swf");
  expect(mapFile("Somewhere-New")).toBe("maps_SomewhereNew.swf");
});
