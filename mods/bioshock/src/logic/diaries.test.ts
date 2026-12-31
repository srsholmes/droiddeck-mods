import { expect, test } from "vitest";
import { type Diary, paragraphs, shelfOf } from "./diaries.ts";

const entry = (id: string, kind: Diary["kind"]): Diary => ({ id, name: id, kind, text: "" });

test("diaries and radio calls apart, the last one first", () => {
  const list = [entry("a", "diary"), entry("b", "radio"), entry("c", "diary")];
  expect(shelfOf(list, "diary").map((d) => d.id)).toEqual(["c", "a"]);
  expect(shelfOf([...list, entry("a", "diary")], "diary").map((d) => d.id)).toEqual(["c", "a"]);
  expect(shelfOf(list, "radio").map((d) => d.id)).toEqual(["b"]);
});

test("paragraphs as the game breaks them, without empty ones", () => {
  expect(paragraphs("One \n line.\u2029\u2029 Two.")).toEqual(["One line.", "Two."]);
  expect(paragraphs("")).toEqual([]);
});
