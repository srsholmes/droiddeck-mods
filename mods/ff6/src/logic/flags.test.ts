import { expect, test } from "vitest";
import { bit, rule } from "./flags.ts";

const words = (...set: number[]) => {
  const w = new Array<number>(32).fill(0);
  for (const b of set) w[b >> 5]! |= 1 << (b & 31);
  return w.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
};
const flags = (story: number[], treasure: number[] = []) => ({ story: words(...story), treasure: words(...treasure) });

test("bit 0 is the lowest bit of the first word, and bit 31 its highest", () => {
  expect(bit("00000001", 0)).toBe(true);
  expect(bit("80000000", 31)).toBe(true);
  expect(bit("0000000000000001", 32)).toBe(true);
  expect(bit("00000001", 1)).toBe(false);
});

test("a bit that was not sent is unknown", () => expect(bit("00000001", 32)).toBeUndefined());

test("segments are 256 bits long, as in the game", () => {
  expect(rule("S2:41", flags([297]))).toBe(true);
  expect(rule("S2:41", flags([41]))).toBe(false);
  expect(rule("T1:9", flags([], [9]))).toBe(true);
});

test("and binds before or, brackets and not work", () => {
  expect(rule("S1:1|S1:2&S1:3", flags([1]))).toBe(true);
  expect(rule("(S1:1|S1:2)&S1:3", flags([1]))).toBe(false);
  expect(rule("S1:1&!S1:3", flags([1]))).toBe(true);
});

test("what cannot be known stays unknown, unless the rest decides", () => {
  expect(rule("monster:195", flags([]))).toBeUndefined();
  expect(rule("monster:195|S1:1", flags([1]))).toBe(true);
  expect(rule("monster:195&S1:1", flags([]))).toBe(false);
  expect(rule("", flags([1]))).toBeUndefined();
});
