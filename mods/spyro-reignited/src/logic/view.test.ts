import { expect, test } from "vitest";
import { pageOf, time } from "./view.ts";

const level = {
  status: { stage: "playing" },
  steps: { attached: "ok", build: "ok", names: "ok", game: "ok", save: "ok" },
  place: { active: true, id: 102 },
  levels: { game: 1, list: [] },
  save: { game: 1, state: "known", slot: 1 },
} as const;
const page = (change: object) =>
  pageOf({
    ...level,
    levels: { ...level.levels, list: [] },
    ...change,
  } as Parameters<typeof pageOf>[0]);

test("counts only with the right game and a known save", () => {
  expect(page({})).toBe("level");
  expect(page({ status: { stage: "loading" } })).toBe("level");
  expect(page({ save: { game: 1, state: "unknown" } })).toBe("which-save");
  expect(page({ save: { game: 1, state: "reading" } })).toBe("reading"); // the counts that came last are of another save
  expect(page({ place: { active: true, id: 202 } })).toBe("reading"); // game 2, but what came last is of game 1
  expect(page({ levels: undefined })).toBe("reading");
  expect(page({ steps: { ...level.steps, save: "failed" } })).toBe("no-save");
});
test("before and around the levels", () => {
  expect(page({ status: undefined, place: undefined })).toBe("starting");
  expect(page({ status: { stage: "starting" }, place: { active: false } })).toBe("starting");
  expect(page({ status: { stage: "menu" }, place: { active: false } })).toBe("menu");
  expect(page({ status: { stage: "loading" }, place: { active: false } })).toBe("reading");
  expect(page({ status: { stage: "stopped" } })).toBe("stopped");
  expect(page({ status: { stage: "unsupported" } })).toBe("unsupported");
});
test("times", () => {
  expect([104.2, 59.96, 9.04].map(time)).toEqual(["1:44.2", "1:00.0", "0:09.0"]);
});
