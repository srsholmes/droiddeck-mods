// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { App } from "../app.tsx";
import { mount } from "../companion.ts";
import { eventText } from "../logic/events.ts";
import { stillAbove } from "../logic/places.ts";
import type { Status, World } from "../protocol.ts";
import { places } from "../settings.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let say = (_: string) => {};
let sent: string[][] = [];
const fixture = readFileSync(join(import.meta.dirname, "../../fixtures/map-blood-moon-low-life.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean);
const message = (t: string, more: object) => act(() => say(JSON.stringify({ t, v: 1, session: "map-blood-moon-low-life", seq: 99, ...more })));
const status = (more: Partial<Status>) => message("status", { stage: "playing", multiplayer: false, parts: { me: "ok", map: "ok" }, slowestMs: 1, ...more });
const files = (open: boolean) => message("hello", { mod: "0.1.4", ...(open && { files: true }) });
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent.trim()) === name)!;
const tap = (name: string) => act(() => button(name).click());
const page = () => document.body.textContent;
/** Which of the parts the page shows on each tab. */
const onEveryTab = () =>
  [button("Map") ? "Map" : "Now", "Bag", "Next", "Setup"].map((name) => {
    tap(name);
    return [
      document.querySelector('header [aria-label="Life"]') && "life",
      document.querySelector('header [aria-label^="Mana"]') && "mana",
      button("Closer") && "map",
    ]
      .filter(Boolean)
      .join(" ");
  });

beforeAll(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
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
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  act(() => (places.move("map", "both"), places.move("health", "both")));
  files(true);
  status({});
  sent = [];
});

test("untouched: life and mana on every tab, the map on its own, and the game is asked to hide nothing", () => {
  expect(onEveryTab()).toEqual(["life mana map", "life mana", "life mana", "life mana"]);
  act(() => void vi.advanceTimersByTime(5000));
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.flat()).toEqual([]);
});

test("each part on its own: hidden above it stays here, hidden here nothing else goes", () => {
  tap("Setup");
  tap("Life and mana: Bottom");
  expect(sent).toEqual([["health"]]);
  expect(onEveryTab()).toEqual(["life mana map", "life mana", "life mana", "life mana"]);
  tap("Map: Bottom");
  expect(sent.at(-1)).toEqual(["map", "health"]);
  tap("Life and mana: Top");
  expect(sent.at(-1)).toEqual(["map"]);
  expect(onEveryTab()).toEqual(["map", "", "", ""]);
  tap("Life and mana: Both");
  tap("Map: Top");
  expect(sent.at(-1)).toEqual([]);
  expect(onEveryTab()).toEqual(["life mana", "life mana", "life mana", "life mana"]);
  tap("Now");
  expect(page()).toMatch(/Blood moon.*Poisoned.*Ironskin.*Your bed/);
});

test("a map this page cannot draw is not taken from the top", () => {
  files(false);
  tap("Setup");
  tap("Map: Bottom");
  tap("Life and mana: Bottom");
  expect(sent.at(-1)).toEqual(["health"]);
});

test("it says so, after a moment, when the game still draws what should be only here", () => {
  const told = () => /still shows this on top too: ([^.]*)/.exec(page())?.[1];
  tap("Setup");
  tap("Map: Bottom");
  expect(told()).toBeUndefined();
  act(() => void vi.advanceTimersByTime(2500));
  expect(told()).toBe("Map");
  status({ hidden: ["map"] });
  expect(told()).toBeUndefined();
});

test("nothing to say before a world is open", () => {
  const now = (more: Partial<Status>): Status => ({ stage: "playing", multiplayer: false, parts: {}, slowestMs: 1, ...more });
  expect(stillAbove(["map"], undefined)).toEqual([]);
  expect(stillAbove(["map"], now({ stage: "title" }))).toEqual([]);
  expect(stillAbove(["map", "health"], now({ hidden: ["health"] }))).toEqual(["map"]);
});

test("only an invasion has attackers left", () => {
  const world = { invasionLeft: 61.6 } as World;
  expect(eventText("goblins", world)).toBe("Goblin army: 62% left");
  expect(eventText("blood-moon", world)).toBe("Blood moon");
  expect(eventText("goblins", { ...world, invasionLeft: undefined } as unknown as World)).toBe("Goblin army");
});
