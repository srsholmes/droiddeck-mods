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
const fixture = readFileSync(join(import.meta.dirname, "../../fixtures/moss-grotto.jsonl"), "utf8")
  .split("\n")
  .filter(Boolean);
const status = (more: Partial<Status>) =>
  act(() => say(JSON.stringify({ t: "status", v: 1, session: "fixture", seq: 99, stage: "playing", parts: { hornet: "ok" }, slowestMs: 1, ...more })));
const button = (name: string) => [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
const tap = (name: string) => act(() => button(name).click());
/** Which of the two parts the page shows now. */
const shown = () => ["Masks", "Silk", " rosaries"].filter((name) => document.querySelector(`header [aria-label$="${name}"]`)).join("");
const onEveryTab = () =>
  ["Map", "Crest", "Tasks", "Setup"].map((name) => {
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
  act(() => (places.move("health", "both"), places.move("money", "both")));
  status({});
  sent = [];
});

test("untouched: all on the map, nothing on the other tabs, and the game is asked to hide nothing", () => {
  expect(onEveryTab()).toEqual(["MasksSilk rosaries", "", "", ""]);
  act(() => void vi.advanceTimersByTime(5000));
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.flat()).toEqual([]);
});

test("each part on its own: gone above means on every tab here, gone here means on none", () => {
  tap("Setup");
  tap("Masks and silk: Bottom");
  expect(sent).toEqual([["health"]]);
  expect(onEveryTab()).toEqual(["MasksSilk rosaries", "MasksSilk", "MasksSilk", "MasksSilk"]);
  tap("Rosaries and shards: Bottom");
  expect(sent.at(-1)).toEqual(["health", "money"]);
  expect(onEveryTab()).toEqual(["MasksSilk rosaries", "MasksSilk rosaries", "MasksSilk rosaries", "MasksSilk rosaries"]);
  tap("Masks and silk: Top");
  expect(sent.at(-1)).toEqual(["money"]);
  expect(onEveryTab()).toEqual([" rosaries", " rosaries", " rosaries", " rosaries"]);
  tap("Rosaries and shards: Top");
  expect(sent.at(-1)).toEqual([]);
  expect(onEveryTab()).toEqual(["", "", "", ""]);
});

test("it says so, after a moment, when the game still draws what should be only here", () => {
  const told = () => /still shows this on top too: ([^.]*)/.exec(document.body.textContent)?.[1];
  tap("Setup");
  tap("Masks and silk: Bottom");
  expect(told()).toBeUndefined();
  act(() => void vi.advanceTimersByTime(2500));
  expect(told()).toBe("Masks and silk");
  status({ hidden: ["health"] });
  expect(told()).toBeUndefined();
});

test("a tab that is empty in the next save is left for good", () => {
  const tasks = (load: number, ids: string[]) => {
    const line = fixture.map((l) => JSON.parse(l) as { t: string; list: object[] }).find((l) => l.t === "tasks")!;
    act(() => say(JSON.stringify({ ...line, seq: 99, load, list: ids.map((id) => ({ ...line.list[0], id })) })));
  };
  const open = () => document.querySelector("nav [aria-current], nav [aria-selected=true]")?.textContent;
  const save = (load: number) => ({ save: { slot: 1, load, played: 95 } });
  status(save(7));
  tap("Tasks");
  expect(open()).toBe("Tasks");
  status({ stage: "title" });
  tasks(8, []);
  status(save(8));
  expect(open()).toBe("Map");
  tasks(8, ["a"]);
  expect(button("Tasks, something new")).toBeDefined();
  expect(open()).toBe("Map");
});
