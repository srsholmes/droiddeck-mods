import { expect, test } from "vitest";
import type { Thing } from "../protocol.ts";
import { shelves, short } from "./stores.ts";

const t = (id: string, kind: Thing["kind"], count = 1): Thing => ({ id, name: id, kind, count });

test("shelves in our order, things in the game's, nothing empty", () => {
  expect(shelves([t("b", "food"), t("wood", "material"), t("a", "food"), t("none", "gift", 0)]).map((s) => [s.kind, s.things.map((x) => x.id)])).toEqual([
    ["material", ["wood"]],
    ["food", ["b", "a"]],
  ]);
});

test("numbers stay short and never round up", () => {
  expect([0, 999, 1000, 1999, 12_990].map(short)).toEqual(["0", "999", "1k", "1.9k", "12k"]);
});
