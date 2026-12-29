import { expect, test } from "vitest";
import { leftHere, readIcons, shown, withoutHints } from "./icons.ts";

const square = (x: number) => [x, 0, x + 10, 0, x + 10, 10, x, 10];
const rooms = [square(0), square(10), square(20)];
const seen = "210"; // visited, discovered, hidden
const read = (kind: number, x: number, flags: number) => readIcons([[kind, x, 5, flags]], rooms, seen)[0]!;

test("an icon is on the map when its room was visited", () => {
  expect(read(29, 5, 8).known).toBe(true);
  expect(read(29, 15, 8).known).toBe(false);
  expect(read(29, 25, 8).known).toBe(false);
  expect(read(29, 99, 8).known).toBe(false); // outside every room
});

test("doors, walls and keystones show in rooms seen from next door", () => {
  expect(read(15, 15, 8).known).toBe(true);
  expect(read(15, 25, 8).known).toBe(false);
});

test("secrets stay secret until they are out", () => {
  expect(read(29, 5, 8 + 2).known).toBe(false);
  expect(read(2, 15, 8 + 2).known).toBe(false);
  expect(read(2, 5, 8 + 2 + 1).known).toBe(true);
  expect(read(29, 5, 8 + 16).known).toBe(false); // hangs on a condition we do not read
});

test("what the player bought on the map shows anywhere", () => expect(read(24, 25, 8 + 2 + 4).known).toBe(true));

test("kinds without a name here are not drawn", () => expect(readIcons([[60, 5, 5, 8]], rooms, seen)).toEqual([]));

const icons = readIcons(
  [
    [33, 5, 5, 8], // life fragment, on the map
    [11, 25, 5, 8], // whole life cell, not found
    [33, 6, 5, 9], // taken
    [29, 5, 6, 0], // the game does not keep track of this one
    [13, 5, 7, 0], // well
  ],
  rooms,
  seen,
);

test("what is left counts only what the game keeps track of", () => expect(leftHere(icons)).toEqual([{ row: 0, left: 2, known: 1 }]));

test("tapping a kind lights what is on the map; the rest only when asked for", () => {
  expect(shown(icons, undefined, false).map((s) => [s.icon.kind, s.lit])).toEqual([
    [33, false],
    [29, false],
    [13, false],
  ]);
  expect(shown(icons, 0, false).filter((s) => s.lit)).toHaveLength(1);
  expect(shown(icons, 0, true).filter((s) => s.lit)).toHaveLength(2);
  expect(shown(icons, undefined, true).filter((s) => !s.icon.known)).toEqual([]);
});

test("without hints a secret that nothing tells is out stays hidden", () => {
  const list = readIcons(
    [
      [13, 5, 5, 2], // a secret the game keeps no track of
      [2, 5, 5, 8 + 2 + 1],
      [24, 25, 5, 8 + 2 + 4],
      [33, 25, 5, 8],
      [33, 5, 5, 8],
    ],
    rooms,
    seen,
  );
  expect(withoutHints(list).map((i) => i.kind)).toEqual([2, 24, 33]);
});
