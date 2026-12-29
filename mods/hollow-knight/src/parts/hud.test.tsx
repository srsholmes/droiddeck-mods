// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { App } from "../app.tsx";
import { mount } from "../companion.ts";
import type { Status } from "../protocol.ts";
import { places } from "../settings.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let say = (_: string) => {};
let sent: string[][] = [];
const fixture = readFileSync(join(import.meta.dirname, "../../fixtures/crossroads.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean);
const status = (more: Partial<Status>) =>
  act(() => say(JSON.stringify({ t: "status", v: 1, session: "fixture", seq: 99, stage: "playing", parts: { knight: "ok" }, slowestMs: 1, ...more })));
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
const tap = (name: string) => act(() => button(name).click());
/** Which of the two parts the page shows now. */
const shown = () => ["Masks", "Soul", " Geo"].filter((name) => document.querySelector(`header [aria-label$="${name}"]`)).join("");
const onEveryTab = () =>
  ["Map", "Charms", "Found", "Setup"].map((name) => {
    tap(name);
    return shown();
  });

beforeAll(() => {
  vi.useFakeTimers();
  let link = (_: "connected") => {};
  const bridge: Partial<DroidDeckBridge> = {
    onMessage: (fn) => void (say = fn),
    onStatus: (fn) => void (link = fn),
    send: (text) => (sent.push((JSON.parse(text) as { args: { parts: string[] } }).args.parts), true),
    gameFileUrl: (path) => path,
    readGameFile: () => Promise.reject(new Error("no game here")),
  };
  Object.assign(window, { droiddeck: bridge });
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  act(() => link("connected"));
  act(() => fixture.forEach((line) => say(line)));
});
afterAll(() => void vi.useRealTimers());
beforeEach(() => {
  act(() => (places.move("health", "both"), places.move("geo", "both")));
  status({});
  sent = [];
});

test("untouched: all on the map, nothing on the other tabs, and the game is asked to hide nothing", () => {
  expect(onEveryTab()).toEqual(["MasksSoul Geo", "", "", ""]);
  act(() => void vi.advanceTimersByTime(5000));
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.flat()).toEqual([]);
});

test("each part on its own: gone above means on every tab here, gone here means on none", () => {
  tap("Setup");
  tap("Masks and soul: Bottom");
  expect(sent).toEqual([["health"]]);
  expect(onEveryTab()).toEqual(["MasksSoul Geo", "MasksSoul", "MasksSoul", "MasksSoul"]);
  tap("Geo: Bottom");
  expect(sent.at(-1)).toEqual(["health", "geo"]);
  expect(onEveryTab()).toEqual(["MasksSoul Geo", "MasksSoul Geo", "MasksSoul Geo", "MasksSoul Geo"]);
  tap("Masks and soul: Top");
  expect(sent.at(-1)).toEqual(["geo"]);
  expect(onEveryTab()).toEqual([" Geo", " Geo", " Geo", " Geo"]);
  tap("Geo: Top");
  expect(sent.at(-1)).toEqual([]);
  expect(onEveryTab()).toEqual(["", "", "", ""]);
});

test("it says so, after a moment, when the game still draws what should be only here", () => {
  const told = () => /still shows this on top too: ([^.]*)/.exec(document.body.textContent)?.[1];
  tap("Setup");
  tap("Masks and soul: Bottom");
  expect(told()).toBeUndefined();
  act(() => void vi.advanceTimersByTime(2500));
  expect(told()).toBe("Masks and soul");
  status({ hidden: ["health"] });
  expect(told()).toBeUndefined();
});
