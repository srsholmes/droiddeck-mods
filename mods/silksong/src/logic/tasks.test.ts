import { expect, test } from "vitest";
import { grouped, progress, type Task } from "./tasks.ts";

const task = (id: string, more: Partial<Task> = {}): Task => ({
  id,
  name: id,
  type: "",
  color: "#fff",
  text: "",
  pic: "",
  main: false,
  done: false,
  ready: false,
  steps: [],
  ...more,
});

test("main wish first, finished ones apart", () => {
  const { open, done } = grouped([task("a"), task("b", { done: true }), task("c", { main: true })]);
  expect(open.map((t) => t.id)).toEqual(["c", "a"]);
  expect(done.map((t) => t.id)).toEqual(["b"]);
});

test("progress adds up all steps", () => {
  expect(
    progress(
      task("a", {
        steps: [
          { have: 1, need: 2 },
          { have: 3, need: 3 },
        ],
      }),
    ),
  ).toBe("4/5");
  expect(progress(task("a", { steps: [{ have: 2 }] }))).toBe("2");
  expect(progress(task("a"))).toBeUndefined();
  expect(progress(task("a", { done: true, steps: [{ have: 1, need: 1 }] }))).toBeUndefined();
});
