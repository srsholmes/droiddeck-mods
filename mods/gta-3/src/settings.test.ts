import { readStored } from "@mods/kit";
import { afterEach, expect, test, vi } from "vitest";
import { onOff } from "./settings.ts";

afterEach(() => vi.unstubAllGlobals());

test("a switch turned on in 0.1.0 is still on under its new name", () => {
  const kept = new Map([["show-packages", "on"]]);
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
    removeItem: (k: string) => kept.delete(k),
  });
  const read = () => readStored("gta-3.show-packages", onOff, { was: "show-packages" });
  expect([read(), read()]).toEqual([true, true]);
  expect([...kept.keys()]).toEqual(["gta-3.show-packages"]);
  expect(readStored("gta-3.show-rampages", onOff, { was: "show-rampages" })).toBeUndefined();
});
