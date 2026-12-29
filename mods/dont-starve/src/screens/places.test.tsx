// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { App } from "../app.tsx";
import { mount } from "../companion.ts";
import { stillAbove } from "../logic/places.ts";
import type { Hello } from "../protocol.ts";
import { change, places } from "../settings.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let say = (_: string) => {};
let sent: string[][] = [];
const lines = readFileSync(join(import.meta.dirname, "../../fixtures/day.jsonl"), "utf8")
  .split("\n")
  .filter((l) => l.startsWith('{"t":'));
const session = (JSON.parse(lines[0]!) as { session: string }).session;
const message = (t: string, more: object) => act(() => say(JSON.stringify({ t, v: 1, session, seq: 99, ...more })));
const hello = (more: Partial<Hello> = {}) => message("hello", { exporter: "0.1.4", stage: "world", ...more });
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent.trim()).startsWith(name))!;
const tap = (name: string) => act(() => button(name).click());
/** Which of the parts the page shows now, large or small. */
const shown = () => {
  const has = (label: string) => document.querySelector(`[aria-label^="${label}"]:not(button, [role=group]:has(button), [role=switch])`) !== null;
  return [has("Clock") && "clock", ["Health", "Hunger", "Sanity"].every(has) && "meters"].filter(Boolean).join(" ");
};
const everywhere = () => {
  const found = ["Now", "Food", "Craft", "Setup"].map((name) => {
    tap(name);
    return shown();
  });
  tap("Now");
  tap("Summer"); // the packing list
  return [...found, shown()];
};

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
  act(() => lines.forEach((line) => say(line)));
});
afterAll(() => void vi.useRealTimers());
beforeEach(() => {
  act(() => (places.move("clock", "both"), places.move("meters", "both"), change({ hints: true })));
  hello();
  sent = [];
});

test("untouched: all on Now, nothing on the other pages, and the game is asked to hide nothing", () => {
  expect(everywhere()).toEqual(["clock meters", "", "", "", ""]);
  act(() => void vi.advanceTimersByTime(5000));
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.flat()).toEqual([]);
});

test("each part on its own: gone above means on every page here, gone here means on none", () => {
  tap("Setup");
  tap("Health, hunger, sanity: Bottom");
  expect(sent).toEqual([["meters"]]);
  expect(everywhere()).toEqual(["clock meters", "meters", "meters", "meters", "meters"]);
  tap("Setup");
  tap("Clock: Bottom");
  expect(sent.at(-1)).toEqual(["clock", "meters"]);
  expect(everywhere()).toEqual(Array(5).fill("clock meters"));
  tap("Setup");
  tap("Health, hunger, sanity: Top");
  expect(sent.at(-1)).toEqual(["clock"]);
  expect(everywhere()).toEqual(Array(5).fill("clock"));
  tap("Setup");
  tap("Clock: Top");
  expect(sent.at(-1)).toEqual([]);
  expect(everywhere()).toEqual(Array(5).fill(""));
});

test("without hints the food page has them too", () => {
  act(() => (change({ hints: false }), places.move("meters", "bottom")));
  tap("Food");
  expect(document.body.textContent).toContain("Hints are off");
  expect(shown()).toBe("meters");
});

test("it says so, after a moment, when the game still draws what should be only here", () => {
  const told = () => /still shows this on top too: ([^.]*)/.exec(document.body.textContent)?.[1];
  tap("Setup");
  tap("Clock: Bottom");
  expect(told()).toBeUndefined();
  act(() => void vi.advanceTimersByTime(2500));
  expect(told()).toBe("Clock");
  hello({ hidden: ["clock"] });
  expect(told()).toBeUndefined();
});

test("the clock in the caves is the game's own business", () => {
  const now: Hello = { exporter: "0.1.4", stage: "world", hidden: ["meters"] };
  expect(stillAbove(["clock", "meters"], now, { place: "caves" })).toEqual([]);
  expect(stillAbove(["clock", "meters"], now, { place: "surface" })).toEqual(["clock"]);
});
