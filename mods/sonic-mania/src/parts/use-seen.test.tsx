// @vitest-environment happy-dom
// What was seen is remembered, whatever the page shows meanwhile.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readStored, type DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { App } from "../app.tsx";
import { mount } from "../companion.ts";
import { readSeen, Seen } from "../logic/seen.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let say = (_: string) => {};
let seq = 100;
const send = (t: string, fields: object) => act(() => say(JSON.stringify({ t, v: 1, session: "made-up", seq: ++seq, ...fields })));
const at = (x: number, y: number, visit = 3) => send("at", { visit, x, y, vx: 0, vy: 0 });
const tap = (name: string) =>
  act(() => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!.click());
const lines = readFileSync(join(import.meta.dirname, "../../fixtures/act.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean);
const kept = (key: string) => new Seen(6144, 1024, readStored("sonic-mania.seen", readSeen)?.[key]);

beforeAll(() => {
  vi.useFakeTimers();
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) });
  let link = (_: "connected") => {};
  const bridge: Partial<DroidDeckBridge> = {
    info: { appId: null, id: "", version: "", gameFiles: false, commands: false },
    onMessage: (fn) => void (say = fn),
    onStatus: (fn) => void (link = fn),
  };
  Object.assign(window, { droiddeck: bridge });
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  act(() => link("connected"));
  act(() => lines.forEach((line) => say(line)));
});
afterAll(() => (vi.useRealTimers(), vi.unstubAllGlobals()));

test("it is written some seconds later, also what was seen while Setup was open", () => {
  expect(kept("PMZ-1").at(5000, 500)).toBe(false);
  tap("Setup");
  at(5000, 500);
  at(4300, 500);
  tap("Close");
  act(() => void vi.advanceTimersByTime(5100));
  expect(kept("PMZ-1").at(5000, 500)).toBe(true);
  expect(kept("PMZ-1").at(3500, 500)).toBe(false);
});
test("the next act has its own, what was new is written before, and a late place of the old act counts for neither", () => {
  at(3500, 500);
  const old = JSON.parse(lines.find((l) => l.includes('"t":"act"'))!) as object;
  send("act", { ...old, visit: 4, key: "PMZ-2", act: "2" });
  expect(kept("PMZ-1").at(3500, 500)).toBe(true);
  at(1000, 500, 3);
  at(2200, 500, 4);
  act(() => void window.dispatchEvent(new Event("pagehide")));
  expect(kept("PMZ-2").at(1000, 500)).toBe(false);
  expect(kept("PMZ-2").at(2200, 500)).toBe(true);
  expect(kept("PMZ-1").at(2200, 500)).toBe(false);
});
test("another page that saw more meanwhile keeps it", () => {
  const other = kept("PMZ-2");
  other.look(5000, 500);
  localStorage.setItem("sonic-mania.seen", JSON.stringify({ ...readStored("sonic-mania.seen", readSeen), "PMZ-2": other.pack() }));
  at(3300, 500, 4);
  act(() => void vi.advanceTimersByTime(5100));
  expect(kept("PMZ-2").at(5000, 500)).toBe(true);
  expect(kept("PMZ-2").at(3300, 500)).toBe(true);
});
test("Time Attack and competitions are played without a save: no emeralds and no extra lives are told", () => {
  expect(document.body.textContent).toContain("to 1-up");
  send("marks", { visit: 4, closed: true, passed: [] });
  expect(document.body.textContent).toContain("No emeralds in this mode");
  expect(document.body.textContent).not.toContain("to 1-up");
  send("marks", { visit: 4, used: [], passed: [] });
});
test("a save that can't be found any more is not shown as yours", () => {
  const steps = { attached: "ok", build: "ok", files: "ok", scene: "ok", save: "ok" };
  send("save", { emeralds: [0], continues: 0 });
  expect(document.body.textContent).not.toContain("could not be read");
  send("steps", { ...steps, save: "failed" });
  expect(document.body.textContent).toContain("Your emeralds could not be read");
  send("status", { stage: "special" });
  send("act", { active: false });
  expect(document.body.textContent).toContain("Special Stage");
  expect(document.body.textContent).toContain("Your emeralds could not be read");
});
