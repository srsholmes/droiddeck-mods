import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readStored, writeStored } from "./index.ts";
import { createSettings } from "./react.tsx";

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const block = () => {
  const no = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: no, setItem: no, removeItem: no });
};
const words = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : undefined);

test("what was written comes back, checked", () => {
  writeStored("a.b", ["x", 1, "y"]);
  expect(readStored("a.b", words)).toEqual(["x", "y"]);
  writeStored("a.b", 5);
  expect(readStored("a.b", words)).toBeUndefined();
  expect(readStored("a.none", words)).toBeUndefined();
});

test("a renamed key keeps its value, plain text from an older page included", () => {
  kept.set("show-packages", "on");
  const on = (v: unknown) => (v === "on" ? true : typeof v === "boolean" ? v : undefined);
  expect(readStored("gta-3.show-packages", on, { was: "show-packages" })).toBe(true);
  expect([...kept]).toEqual([["gta-3.show-packages", "true"]]);
  kept.set("show-packages", "off");
  expect(readStored("gta-3.show-packages", on, { was: "show-packages" })).toBe(true);
});

test("blocked storage is as good as empty", () => {
  block();
  expect(() => writeStored("a.b", 1)).not.toThrow();
  expect(readStored("a.b", words, { was: "b" })).toBeUndefined();
  const { get, change } = createSettings("a.settings", { ahead: false });
  change({ ahead: true });
  expect(get()).toEqual({ ahead: true });
});

test("settings start from the defaults, keep changes and forget odd values", () => {
  const defaults = { ahead: false, size: 2 };
  createSettings("a.settings", defaults).change({ ahead: true });
  expect(createSettings("a.settings", defaults).get()).toEqual({ ahead: true, size: 2 });
  kept.set("a.settings", '{"ahead":"yes","size":3,"gone":1}');
  expect(createSettings("a.settings", defaults).get()).toEqual({ ahead: false, size: 3 });
  for (const odd of ["{oops", "null", "[1]", '"text"']) {
    kept.set("a.settings", odd);
    expect(createSettings("a.settings", defaults).get()).toEqual(defaults);
  }
});

test("a check of its own decides which words count", () => {
  type S = { weakness: "always" | "scan" };
  const load = () => createSettings<S>("a.settings", { weakness: "always" }, (v) => ({ weakness: v.weakness === "scan" ? "scan" : undefined })).get();
  kept.set("a.settings", '{"weakness":"scan"}');
  expect(load()).toEqual({ weakness: "scan" });
  kept.set("a.settings", '{"weakness":"never"}');
  expect(load()).toEqual({ weakness: "always" });
});
