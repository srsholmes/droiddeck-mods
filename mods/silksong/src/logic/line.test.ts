import { expect, test } from "vitest";
import type { Crest, Tasks } from "../protocol.ts";
import { lineFor, movedTask, newTool, taskIds } from "./line.ts";

const tool = (id: string, kind: Crest["tools"][number]["kind"] = "red") => ({ id, name: `The ${id}`, text: "", kind, pic: `tool:${id}` });
const crest = (...ids: string[]): Crest => ({ load: 1, name: "", text: "", pic: "", slots: [], tools: ids.map((id) => tool(id)) });
const task = (id: string, have: number, more: Partial<Tasks["list"][number]> = {}) => ({
  id,
  name: `Task ${id}`,
  type: "",
  color: "",
  text: "",
  pic: "",
  main: false,
  done: false,
  ready: false,
  steps: [{ have, need: 3 }],
  ...more,
});
const tasks = (...list: Tasks["list"]): Tasks => ({ load: 1, list });
const isNew = (id: string) => id.startsWith("new");

test("one new tool is news, and so are two; three at once are not", () => {
  expect(newTool(crest(), crest("a", "new1"), isNew)).toMatchObject({ tool: { id: "new1" } });
  expect(newTool(crest(), crest("new1", "new2"), isNew)).toMatchObject({ tool: { id: "new1" } });
  expect(newTool(crest(), crest("new1", "new2", "new3"), isNew)).toBeUndefined();
  expect(newTool(crest(), crest("a"), isNew)).toBeUndefined();
});

test("a task that counts up or gets ready is news", () => {
  expect(movedTask(tasks(task("a", 1)), tasks(task("a", 2)))).toMatchObject({ task: { id: "a" } });
  expect(movedTask(tasks(task("a", 3)), tasks(task("a", 3, { ready: true })))).toMatchObject({ task: { id: "a" } });
});

test("taken on, given away, finished or in another language is not", () => {
  expect(movedTask(tasks(), tasks(task("a", 1)))).toBeUndefined();
  expect(movedTask(tasks(task("a", 2)), tasks(task("a", 1)))).toBeUndefined();
  expect(movedTask(tasks(task("a", 2)), tasks(task("a", 3, { done: true })))).toBeUndefined();
  expect(movedTask(tasks(task("a", 2)), tasks(task("a", 2, { name: "Aufgabe" })))).toBeUndefined();
});

test("money picked up is not, until it is enough", () => {
  const paid = (have: number, ready = false) => tasks(task("a", have, { ready, steps: [{ have, need: 200, money: true }] }));
  expect(movedTask(paid(90), paid(91))).toBeUndefined();
  expect(movedTask(paid(199), paid(200, true))).toMatchObject({ task: { id: "a" } });
});

test("a ready task is something new once more", () =>
  expect(taskIds(tasks(task("a", 3, { ready: true }), task("b", 1), task("c", 1, { done: true })))).toEqual(["a", "a:ready", "b"]));

test("news, then the cocoon, then the pinned task", () => {
  const news = { kind: "tool" as const, tool: tool("pin") };
  const cocoon = { rosaries: 90, area: "The Quiet Moss", x: 1, y: 2 };
  expect(lineFor(news, cocoon, task("a", 1))).toMatchObject({ kind: "news", before: "New tool", name: "The pin", to: { tab: "crest", id: "pin" } });
  expect(lineFor(undefined, cocoon, task("a", 1))).toMatchObject({ kind: "cocoon", name: "The Quiet Moss", money: 90, to: "cocoon" });
  expect(lineFor(undefined, undefined, task("a", 1))).toMatchObject({ kind: "pin", name: "Task a", after: "1 of 3", to: { tab: "tasks", id: "a" } });
  expect(lineFor(undefined, undefined, undefined)).toBeUndefined();
});

test("a cocoon off the map: said, but nowhere to go", () => {
  expect(lineFor(undefined, { rosaries: 0 }, undefined)).toMatchObject({ name: "Your cocoon waits", to: undefined });
});
