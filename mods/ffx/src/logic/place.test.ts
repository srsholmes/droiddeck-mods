import { expect, test } from "vitest";
import { painting } from "../data/places.ts";
import { PRIMERS } from "../data/primers.ts";
import { ROOMS } from "../data/rooms.ts";
import { nextPrimer, placeName, primersHere } from "./place.ts";

test("the game's name for the area, ours for the part", () => {
  expect(placeName(241, "Macalania Woods")).toEqual({ title: "Macalania Woods", part: "Central" });
  expect(placeName(241)).toEqual({ title: "Macalania Woods", part: "Central" });
  expect(placeName(17, "Besaid Village")).toEqual({ title: "Besaid Village" });
  expect(placeName(9999, "Baaj")).toEqual({ title: "Baaj" });
  expect(placeName(9999)).toEqual({ title: "Somewhere in Spira" });
});

test("no part that repeats the game's name or disagrees with it", () => {
  expect(placeName(71, "Salvage Ship - Surface")).toEqual({ title: "Salvage Ship - Surface" });
  expect(placeName(288, "Salvage Ship - Underwater")).toEqual({ title: "Salvage Ship - Underwater" });
  expect(placeName(288, "Salvage Ship")).toEqual({ title: "Salvage Ship", part: "Underwater" });
  expect(placeName(71)).toEqual({ title: "Salvage Ship", part: "Deck" });
});

test("primers: 26 of them, all in rooms we know", () => {
  expect(PRIMERS).toHaveLength(26);
  for (const p of PRIMERS) for (const room of p.rooms) expect(ROOMS[room], `${p.area}, room ${room}`).toBeDefined();
});

test("a primer shows in its own room until it is found", () => {
  expect(primersHere(0, 221).map((p) => p.numeral)).toEqual(["XV"]);
  expect(primersHere(1 << 14, 221)).toEqual([]);
  expect(nextPrimer(0b1, 71, 0)?.numeral).toBe("II");
  expect(nextPrimer(0x3ffffff, 71, 0)).toBeUndefined();
});

test("the next primer is never one the story has left behind", () => {
  const without = (...of: number[]) => of.reduce((all, n) => all & ~(1 << (n - 1)), 0x3ffffff);
  expect(nextPrimer(without(19, 23), 71, 1999)?.numeral).toBe("XIX");
  expect(nextPrimer(without(19, 23), 71, 2000)?.numeral).toBe("XXIII");
  expect(nextPrimer(without(22, 23), 71, 2220)?.numeral).toBe("XXII");
  expect(nextPrimer(without(22, 23), 71, 2221)?.numeral).toBe("XXIII");
  expect(nextPrimer(without(19, 22), 71, 2900)).toBeUndefined();
});

test("no room is called after who waits in it", () => {
  for (const name of Object.values(ROOMS)) expect(name).not.toMatch(/Yunalesca|Spectral Keeper/);
  expect(painting(197)).toBe("ruins");
  expect(painting(317)).toBe("ruins");
});

test("each place gets its painting, and a place without one none", () => {
  expect(painting(241)).toBe("woods");
  expect(painting(241, true)).toBe("glade");
  expect(painting(102)).toBe("macalania");
  expect(painting(313)).toBe("ruins");
  expect(painting(191)).toBe("dream");
  expect(painting(9999)).toBeUndefined();
});
