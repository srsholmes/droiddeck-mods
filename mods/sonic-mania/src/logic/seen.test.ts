import { expect, test } from "vitest";
import { CELL, readSeen, Seen } from "./seen.ts";

test("what was on the screen around the player is seen, the rest is not", () => {
  const seen = new Seen(2048, 512);
  expect(seen.look(1000, 256)).toBe(true);
  expect(seen.at(1000, 256)).toBe(true);
  expect(seen.at(1000 - 180, 256)).toBe(true);
  expect(seen.at(1000 + 180, 256)).toBe(true);
  expect(seen.at(1000 - 260, 256)).toBe(false);
  expect(seen.at(1000, 20)).toBe(false);
  expect(seen.look(1000, 256)).toBe(false);
});
test("at the ends of the act the game's view stops, so more is seen on one side", () => {
  const seen = new Seen(16384, 2048);
  seen.look(64, 2030);
  expect(seen.at(330, 2030)).toBe(true);
  expect(seen.at(500, 2030)).toBe(false);
  expect(seen.at(64, 1850)).toBe(true);
});
test("at the edges and outside of the act nothing breaks", () => {
  const seen = new Seen(100, 100);
  seen.look(0, 0);
  expect(seen.at(0, 0)).toBe(true);
  expect(seen.look(-5000, 9000)).toBe(false);
  expect(seen.at(-1, 0)).toBe(false);
  expect(seen.at(0, 5 * CELL)).toBe(false);
});
test("it is stored and read again; an act of another size starts anew", () => {
  const seen = new Seen(32000, 3072);
  seen.look(16000, 1500);
  expect(new Seen(32000, 3072, seen.pack()).at(16000, 1500)).toBe(true);
  expect(new Seen(16000, 3072, seen.pack()).at(8000, 1500)).toBe(false);
  expect(new Seen(32000, 3072, "%%%").at(16000, 1500)).toBe(false);
});
test("only texts are taken from the storage", () => {
  expect(readSeen({ a: "x", b: 3 })).toEqual({ a: "x" });
  expect(readSeen([1])).toBeUndefined();
  expect(readSeen(null)).toBeUndefined();
});
