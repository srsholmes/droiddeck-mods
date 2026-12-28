import { expect, test } from "vitest";
import { lastOutside } from "./outside.ts";

const [street, room] = [
  { x: 100, y: 200, z: 1 },
  { x: 2, y: 3, z: 999, inside: true },
];
test("inside a building the last place outside stays, but not that of another save", () => {
  const out = lastOutside({}, street, "live");
  const door = lastOutside(out, room, "live");
  expect(door.show).toEqual({ ...street, inside: true });
  expect(lastOutside(door, room, "live").show).toEqual(door.show);
  expect(lastOutside({}, room, "live").show).toBeUndefined(); // the save was loaded inside
  // back to the menu: the old place stays in sight, dimmed; the next save starts in a room
  const menu = lastOutside(out, street, "away");
  expect(menu.show).toEqual(street);
  const loaded = lastOutside(menu, street, "live"); // "playing" comes before the new place
  expect(lastOutside(loaded, room, "live").show).toBeUndefined();
  expect(lastOutside(menu, undefined, "live").show).toBeUndefined();
});
test("a silence indoors does not lose the place", () => {
  const door = lastOutside(lastOutside({}, street, "live"), room, "live");
  const quiet = lastOutside(door, room, "quiet");
  expect(quiet.show).toEqual(door.show);
  expect(lastOutside(quiet, room, "live").show).toEqual(door.show);
  expect(lastOutside(quiet, { ...room, x: 5 }, "live").show).toEqual(door.show);
  expect(lastOutside({}, street, "quiet").show).toEqual(street);
});
