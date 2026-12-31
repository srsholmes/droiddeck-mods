// @vitest-environment happy-dom
// The page over time: what it shows as the game moves on and the player taps.
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { beforeEach, expect, test, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let seq = 0;
let line: (text: string) => void;
let status: (s: BridgeStatus) => void;
const none = { light: 0, dark: 0, bandages: 0, warpLevels: 0, warps: 0, flags: 0 };
const progress = { deaths: 7, open: 127, chapters: Array(7).fill({ ...none, light: 18 }), levels: [[0, 2, 5.5]] };
const say = (t: string, fields: object, session = "a") => act(() => line(JSON.stringify({ t, v: 1, session, seq: ++seq, ...fields })));
const stage = (name: string) => say("status", { stage: name });
const at = (chapter: number, world: number, level: number, more = {}) => say("place", { active: true, chapter, world, level, ...more });
const seen = () => document.body.textContent;
const tap = (name: string) => {
  const button = [...document.querySelectorAll("button")].find((b) => b.textContent === name || b.getAttribute("aria-label")?.startsWith(name));
  if (!button) throw new Error(`no button ${name}`);
  act(() => button.click());
};

beforeEach(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  localStorage.clear();
  vi.resetModules();
  window.droiddeck = {
    info: { appId: null, id: "x", version: "x", gameFiles: false, commands: false },
    onMessage: (fn) => void (line = fn),
    onStatus: (fn) => void (status = fn),
    send: () => false,
    haptic() {},
    gameFileUrl: (p) => p,
    readGameFile: () => Promise.reject(new Error("none")),
  } satisfies DroidDeckBridge;
  const [{ mount }, { App }] = [await import("./companion.ts"), await import("./app.tsx")];
  act(() => mount(<App />));
  act(() => status("connected"));
  stage("levels");
  say("progress", progress);
  at(3, 0, 7);
});

test("starting the picked level brings it up, whatever was looked at", () => {
  tap("Dark");
  expect(seen()).not.toContain("Deaths here");
  stage("playing");
  at(3, 0, 7, { deaths: 0, seconds: 0 });
  expect(seen()).toContain("Deaths here");
  tap("Chapters");
  tap("Forest");
  expect(seen()).not.toContain("Deaths here");
  tap("Now");
  expect(seen()).toContain("Deaths here");
});
test("coming into a level leaves Setup alone, and brings the page back from Chapters", () => {
  tap("Setup");
  stage("playing");
  expect(seen()).toContain("Hints");
  stage("levels");
  tap("Chapters");
  tap("Hell");
  stage("playing");
  expect(seen()).toContain("Deaths in all");
});
test("a level picked by a tap gives way to a new pick in the game", () => {
  expect(seen()).toContain("3-8");
  tap("3-2,");
  expect(seen()).toContain("3-2");
  at(3, 0, 8);
  expect(seen()).toContain("3-9");
  tap("3-2,");
  tap("Now");
  expect(seen()).toContain("3-9");
});
test("the menus show all chapters, not the level left behind", () => {
  stage("chapters");
  say("place", { active: false });
  expect(seen()).toContain("Forest");
  expect(seen()).toContain("Hell");
  expect(seen()).not.toContain("3-8");
});
test("a result shows until it is taken back; one of another level never does", () => {
  stage("finished");
  at(3, 0, 7, { deaths: 1, seconds: 9 });
  say("result", { active: true, chapter: 3, world: 0, level: 7, time: 9.25, first: true });
  expect(seen()).toContain("9.25");
  expect(seen()).toContain("First time");
  at(3, 0, 8, { deaths: 0, seconds: 0 });
  expect(seen()).not.toContain("9.25");
});
test("the dark boss is another one than the light boss", () => {
  say("progress", { ...progress, chapters: [...progress.chapters.slice(0, 5), { ...none, light: 5, flags: 4 }, none] });
  at(6, 0, 99);
  expect(seen()).toMatch(/6 BossBeaten/);
  at(6, 1, 99);
  expect(seen()).toContain("Not beaten yet");
});
test("a boss picked in the game is not shown for another chapter or world", () => {
  at(3, 0, 99);
  expect(seen()).toContain("3 Boss");
  tap("Dark");
  expect(seen()).not.toContain("Boss");
  tap("Chapters");
  tap("Cotton Alley");
  expect(seen()).not.toContain("Boss");
});
test("a game that closed is not described as running; the next start begins empty", () => {
  act(() => status("waiting"));
  expect(seen()).toContain("Waiting for Super Meat Boy");
  tap("Setup");
  expect(seen()).not.toContain("choosing a level");
  act(() => status("connected"));
  say("status", { stage: "starting" }, "b");
  tap("Now");
  expect(seen()).not.toContain("3-8");
  expect(seen()).toContain("isn't loaded yet");
});
