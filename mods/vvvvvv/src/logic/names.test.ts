import { beforeEach, expect, test, vi } from "vitest";
import { nameOf, readNames, remember } from "./names.ts";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
});

test("names are kept, a newer one replaces the old, and the tower has one", () => {
  let names = remember(readNames(), [3, 2], "Here");
  expect(remember(names, [3, 2], "Here")).toBe(names);
  names = remember(names, [3, 2], "Here Again");
  names = remember(names, [9, 14], "Tall");
  expect(nameOf(readNames(), [3, 2])).toBe("Here Again");
  expect(nameOf(names, [9, 0])).toBe("Tall");
  expect(nameOf(names, [0, 0])).toBeUndefined();
});
test("what is stored may be anything", () => {
  kept.set("vvvvvv.names", '{"5":"Good","x":"no","7":3}');
  expect(readNames()).toEqual({ 5: "Good" });
  kept.set("vvvvvv.names", "[1,2]");
  expect(readNames()).toEqual({});
});
