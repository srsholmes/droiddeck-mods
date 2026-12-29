import { expect, test } from "vitest";
import { anyChests, mapLine } from "./map-line.ts";

test("a room without chests says nothing about the place until that is counted", () => {
  expect(mapLine({ here: 0, any: anyChests(0) }).quiet).toBe("Nothing left in this room.");
  expect(mapLine({ here: 0, place: 0, any: anyChests(0, 0) }).quiet).toBe("No chests in this place.");
  expect(mapLine({ here: 0, place: 3, any: anyChests(0, 5) }).quiet).toBe("Nothing left in this room. 3 chests in other rooms here.");
  expect(anyChests(2)).toBe(true);
});
