import { expect, test } from "vitest";
import type { Journal } from "../protocol.ts";
import { firstShown } from "./journal.ts";

const journal: Journal = { has: true, list: ["a", "b", "c", "d"].map((id) => ({ id, name: id, text: "", pic: "" })) };

test("new ones first, then where the player was, then the last", () => {
  expect(firstShown(journal, new Set(["b", "c"]), "a")).toBe("c");
  expect(firstShown(journal, new Set(["b:note"]), "a")).toBe("b");
  expect(firstShown(journal, new Set(), "a")).toBe("a");
  expect(firstShown(journal, new Set(), "gone")).toBe("d");
  expect(firstShown({ has: true, list: [] }, new Set(), undefined)).toBeUndefined();
});
