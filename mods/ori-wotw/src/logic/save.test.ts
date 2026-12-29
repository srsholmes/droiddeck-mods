import { expect, test } from "vitest";
import { ofThisSave } from "./save.ts";

test("what came before the title screen is not taken for the next save's", () => {
  const rooms = { save: 1, area: 1, seen: "210" };
  expect(ofThisSave(rooms, { save: 1 })).toBe(rooms);
  expect(ofThisSave(rooms, { save: 2 })).toBeUndefined();
  expect(ofThisSave(undefined, { save: 2 })).toBeUndefined();
});

test("a game part that does not count saves is believed as before", () => {
  const ori: { light: number; save?: number } = { light: 5 };
  expect(ofThisSave(ori, {})).toBe(ori);
});
