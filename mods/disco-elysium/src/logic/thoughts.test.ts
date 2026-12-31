import { expect, test } from "vitest";
import { progress, sortThoughts, type Thought } from "./thoughts.ts";

const thought = (id: string, state: Thought["state"], left?: number, total?: number): Thought => ({ id, name: id, state, left, total });

test("what finishes first comes first", () => {
  const list = [
    thought("k", "known"),
    thought("f", "fixed"),
    thought("slow", "cooking", 90),
    thought("?", "cooking"),
    thought("soon", "cooking", 5),
    thought("r", "ready"),
  ];
  expect(sortThoughts(list).map((t) => t.id)).toEqual(["r", "soon", "slow", "?", "f", "k"]);
});

test("progress is only for a thought being internalised whose times are known", () => {
  expect(progress(thought("a", "cooking", 30, 120))).toBe(0.75);
  expect(progress(thought("a", "cooking", 130, 120))).toBe(0);
  expect(progress(thought("a", "cooking", 30))).toBeUndefined();
  expect(progress(thought("a", "cooking", 30, 0))).toBeUndefined();
  expect(progress(thought("a", "fixed", 0, 120))).toBeUndefined();
});
