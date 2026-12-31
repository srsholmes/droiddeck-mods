import { expect, test } from "vitest";
import { direction } from "./directions.ts";
import { ALWAYS, isOpen, passed, type Story } from "./gates.ts";

const story = (scenario: number | undefined, ...on: number[]): Story => {
  const flags = new Uint8Array(64);
  for (const n of on) flags[n >> 3]! |= 1 << (n & 7);
  return { flags, scenario, exit: undefined };
};
const row = [100, 200, 300 | 0x8000];

test("every number the story has passed turns a gate over", () => {
  expect([50, 100, 199, 200, 299, 300, 5000].map((n) => passed(row, n))).toEqual([false, true, true, false, false, true, true]);
  expect(passed(row, 0xffff)).toBe(false); // -1, before everything
  expect(passed(row, undefined)).toBe(false);
  expect(passed(undefined, 100)).toBe(false);
});

test("a gate is a switch, a point in the story, or none", () => {
  expect(isOpen(ALWAYS, undefined, [])).toBe(true);
  expect(isOpen(90, undefined, [])).toBe(false);
  expect([isOpen(90, story(0, 90), []), isOpen(91, story(0, 90), []), isOpen(1, story(0, 1), []), isOpen(600, story(0), [])]).toEqual([
    true,
    false,
    false,
    false,
  ]);
  expect([isOpen(0x4001, story(150), [undefined, row]), isOpen(0x4001, story(250), [undefined, row]), isOpen(0x4000, story(150), [undefined])]).toEqual([
    true,
    false,
    false,
  ]);
});

test("where to go next: the last line whose time has come and whose gate is open", () => {
  const lines = [{ from: 0, gate: ALWAYS, text: "Wait" }, { from: 100, gate: ALWAYS, text: "Go" }, { from: 100, gate: 90, text: "Run" }]; // prettier-ignore
  expect([0, 99, 100].map((n) => direction(lines, story(n), []))).toEqual(["Wait", "Wait", "Go"]);
  expect(direction(lines, story(100, 90), [])).toBe("Run");
  expect(direction(lines, story(undefined), [])).toBeUndefined();
  expect(direction(lines, undefined, [])).toBeUndefined();
});
