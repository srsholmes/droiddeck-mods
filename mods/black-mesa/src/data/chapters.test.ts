import { expect, test } from "vitest";
import { chapterOf } from "./chapters.ts";

/** Where each chapter starts, from the game's campaigns/blackmesa.json. */
const STARTS =
  "bm_c0a0a bm_c1a0a bm_c1a1a bm_c1a2a bm_c1a3a bm_c1a4a bm_c2a1a bm_c2a2a bm_c2a3a bm_c2a4a bm_c2a4e bm_c2a5a bm_c3a1a bm_c3a2a bm_c4a1a bm_c4a2a bm_c4a3a bm_c4a4a bm_c5a1a".split(
    " ",
  );

test("every chapter starts where the game says", () => {
  expect(STARTS.map((m) => chapterOf(m)?.number)).toEqual(STARTS.map((_, i) => i + 1));
  expect(STARTS.map((m) => chapterOf(m)?.part)).toEqual(STARTS.map(() => 1));
});

test("a map is one part of its chapter", () => {
  expect(chapterOf("bm_c1a4b")).toEqual({ number: 6, name: "Blast Pit", part: 2, parts: 5 });
  expect(chapterOf("bm_c2a4h")).toMatchObject({ number: 11, part: 4, parts: 4 });
  expect(chapterOf("bm_c4a1b_expensive")).toMatchObject({ number: 15, part: undefined, parts: 6 });
});

test("other maps belong to none", () => {
  for (const map of ["dm_bounce", "bshift_c1a1a", "background01", "credits", ""]) expect(chapterOf(map)).toBeUndefined();
});
