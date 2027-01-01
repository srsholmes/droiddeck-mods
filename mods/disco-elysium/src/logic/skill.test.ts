import { expect, test } from "vitest";
import { reasons, shift } from "./skill.ts";

test("the parts of a skill, the steady ones first", () => {
  const skill = {
    value: 5,
    base: 3,
    rank: 1,
    because: [
      { amount: 2, kind: "item" as const, name: "Green hat" },
      { amount: -1, kind: "drug" as const },
    ],
  };
  expect(reasons(7, skill)).toEqual({
    complete: true,
    list: [
      { amount: "3", text: "Psyche" },
      { amount: "+1", text: "Skill point spent" },
      { amount: "+2", text: "Green hat", bad: false },
      { amount: "−1", text: "A drug", bad: true },
    ],
  });
  expect(shift(skill)).toBe(1);
});

test("what being hurt takes off, and what the signature skill gives", () => {
  const skill = {
    value: 4,
    base: 5,
    rank: 0,
    because: [
      { amount: 1, kind: "signature" as const },
      { amount: -2, kind: "damage" as const },
    ],
  };
  expect(reasons(6, skill).list.slice(1)).toEqual([
    { amount: "+1", text: "Signature skill", bad: false },
    { amount: "−2", text: "Damage", bad: true },
  ]);
});

test("what counts for one of the senses only is listed, but is not in the number", () => {
  const skill = { value: 2, base: 2, rank: 0, because: [{ amount: 3, kind: "thought" as const, name: "Lighthouse", part: "sight" as const }] };
  expect(reasons(19, skill)).toEqual({
    complete: true,
    list: [
      { amount: "2", text: "Motorics" },
      { amount: "+3", text: "Lighthouse (sight only)", bad: false },
    ],
  });
  expect(shift(skill)).toBe(0);
});

test("a bonus for empty hands raises the number, and the parts say that something is missing", () => {
  const skill = { value: 5, base: 2, rank: 1, because: [] };
  expect(reasons(20, skill).complete).toBe(false);
  expect(shift(skill)).toBe(2);
});

test("says when the parts do not explain the number", () => {
  expect(reasons(0, { value: 6, base: 3, rank: 0, because: [] })).toEqual({ complete: false, list: [{ amount: "3", text: "Intellect" }] });
  expect(reasons(0, { value: 3, base: 3, rank: 0 }).complete).toBe(false);
  expect(reasons(0, {})).toEqual({ complete: false, list: [] });
  expect(shift({ value: 6, because: [{ amount: 1, kind: "item" }] })).toBe(1); // no more than is known
});
