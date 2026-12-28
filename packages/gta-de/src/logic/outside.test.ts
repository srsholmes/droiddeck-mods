import { expect, test } from "vitest";
import { lastOutside } from "./outside.ts";

test("inside a building the last place outside stays, but not that of another save", () => {
  const [street, room] = [
    { x: 100, y: 200, z: 1 },
    { x: 2, y: 3, z: 999, inside: true },
  ];
  const out = lastOutside({}, street, true);
  const door = lastOutside(out, room, true);
  expect(door.show).toEqual({ ...street, inside: true });
  expect(lastOutside(door, room, true).show).toEqual(door.show);
  expect(lastOutside({}, room, true).show).toBeUndefined(); // the save was loaded inside
  // back to the menu: the old place stays in sight, dimmed; the next save starts in a room
  const menu = lastOutside(out, street, false);
  expect(menu.show).toEqual(street);
  const loaded = lastOutside(menu, street, true); // "playing" comes before the new place
  expect(lastOutside(loaded, room, true).show).toBeUndefined();
  expect(lastOutside(menu, undefined, true).show).toBeUndefined();
});
