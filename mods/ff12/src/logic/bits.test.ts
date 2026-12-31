import { expect, test } from "vitest";
import { bit, bytes } from "./bits.ts";

test("bits of hex, lowest first; outside there is nothing", () => {
  const b = bytes("0180");
  expect([0, 1, 7, 8, 15, 16, -1].map((n) => bit(b, n))).toEqual([true, false, false, false, true, false, false]);
});
