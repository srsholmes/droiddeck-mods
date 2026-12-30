import { beforeEach, expect, test, vi } from "vitest";
import { pinOf } from "./settings.ts";

const key = "silksong.pin.1";
const save = (load: number, played: number) => ({ slot: 1, load, played });
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  });
  localStorage.setItem(key, JSON.stringify({ played: 300, load: 1, id: "oil" }));
});

test("a pin stays with its game", () => {
  expect(pinOf(key, save(1, 300))).toBe("oil");
  expect(pinOf(key, save(2, 340))).toBe("oil");
  expect(pinOf(key, save(3, 400))).toBe("oil");
});

test("a new game in the slot starts without it, and does not get it back after a long first sitting", () => {
  expect(pinOf(key, save(2, 0))).toBeUndefined();
  expect(pinOf(key, save(3, 40))).toBeUndefined();
});
