import { expect, test } from "vitest";
import { sortTasks, type Task } from "./journal.ts";

const task = (id: string, state: Task["state"], day?: number, minutes?: number): Task => ({ id, name: id, state, day, minutes });

test("newest first, finished ones apart, unknown times last", () => {
  const { open, finished } = sortTasks([
    task("a", "open", 1, 500),
    task("b", "done", 1, 510),
    task("c", "open"),
    task("d", "open", 2, 10),
    task("e", "cancelled", 3, 0),
    task("f", "open", 1, 900),
  ]);
  expect(open.map((t) => t.id)).toEqual(["d", "f", "a", "c"]);
  expect(finished.map((t) => t.id)).toEqual(["e", "b"]);
});
