// @vitest-environment happy-dom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./app.tsx";
import { mount } from "./companion.ts";
import { change } from "./settings.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => {
  // The map draws only when it knows its size, which happy-dom never does.
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(460);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300);
});
afterEach(() => {
  act(() => change({ hints: true }));
  vi.restoreAllMocks();
});

const FIXTURES = join(import.meta.dirname, "../fixtures");
const names = readdirSync(FIXTURES)
  .filter((f) => !f.startsWith("nohints-"))
  .map((f) => f.replace(".jsonl", ""));

/** Everything a situation sends, without its taps. The text leaves out the switch, which has to say what it adds. */
function play(name: string) {
  let say = (_: string) => {};
  let status = (_: BridgeStatus) => {};
  window.droiddeck = {
    onMessage: (fn) => (say = fn),
    onStatus: (fn) => (status = fn),
    gameFileUrl: (p) => p,
  } as Partial<DroidDeckBridge> as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  const lines = readFileSync(join(FIXTURES, `${name}.jsonl`), "utf8").split("\n");
  act(() => {
    status("connected");
    for (const line of lines) if (line.includes('"t":')) say(line);
  });
  const read = () => {
    const copy = document.body.cloneNode(true) as HTMLElement;
    copy.querySelector("[aria-pressed]")?.parentElement?.remove();
    return copy.textContent!;
  };
  const tabs = () => [...document.querySelectorAll("nav button")].map((b) => b.textContent!);
  const tap = (text: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === text)!.click());
  return { read, tabs, tap };
}
const dashed = () => document.querySelectorAll("line[stroke-dasharray]").length;
const bridges = () => document.querySelectorAll("line").length - dashed();

test.each(names)("%s: no hint with hints off", (name) => {
  act(() => change({ hints: false }));
  const { read, tabs, tap } = play(name);
  for (const tab of [undefined, ...tabs()]) {
    if (tab) tap(tab);
    expect(read()).toMatch(/Mod|Brutality|Cells|cells/);
    expect(read()).not.toMatch(/door|closes|left to reach|Graveyard|Sepulcher|Stilt/i);
    expect(read()).not.toMatch(/Ossuary|Exits:/);
    expect(dashed()).toBe(0);
  }
});

test("as installed: the doors, the next one on Run, and the ways not taken", () => {
  const { read, tabs, tap } = play("run");
  expect(tabs()).toEqual(["Run", "Map", "Doors", "Setup"]);
  tap("Map");
  expect(dashed()).toBeGreaterThan(0);
  tap("Run");
  expect(read()).toContain("Ossuary");
  tap("Doors");
  expect(read()).toContain("left to reach it");
});

test("the switch in Setup turns hints off, and the map keeps the ways between rooms", () => {
  const { tabs, tap } = play("run");
  tap("Setup");
  tap("Hints: on");
  expect(tabs()).toEqual(["Run", "Map", "Setup"]);
  tap("Map");
  expect(bridges()).toBeGreaterThan(0);
  expect(dashed()).toBe(0);
});

test("hints that go off between runs with Doors open: the next run opens on Run", () => {
  const { read, tap } = play("run");
  const lit = () => document.querySelector("nav [aria-current]")?.textContent;
  tap("Doors");
  expect(lit()).toBe("Doors");
  act(() => change({ hints: false }));
  expect(read()).not.toMatch(/door/i);
  expect(lit()).toBe("Run");
});

test("the exits are named in full, never cut off", () => {
  const { read, tap } = play("map-long-exits");
  tap("Map");
  expect(read()).toContain("Exits: Stilt Village, Slumbering Sanctuary");
  const line = [...document.querySelectorAll("p")].find((p) => p.textContent!.startsWith("Exits:"))!;
  expect(line.className).not.toMatch(/truncate|line-clamp|whitespace-nowrap/);
});

test("one kill is a kill, more are kills", () => {
  expect(play("run-one-kill").read()).toContain("1 kill without a hit");
  act(() => change({ hints: false }));
  expect(play("run").read()).toContain("21 kills without a hit");
});
