// @vitest-environment happy-dom
// The page over time: what it shows as the game moves on and the player taps.
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { beforeEach, expect, test, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let seq = 0;
let line: (text: string) => void;
let status: (s: BridgeStatus) => void;
const say = (t: string, fields: object, session = "a") => act(() => line(JSON.stringify({ t, v: 1, session, seq: ++seq, ...fields })));
const at = (room: [number, number], name?: string) => say("place", { active: true, at: room, ...(name && { name }) });
const crew = [true, false, false, false, false, false];
const seen = () => document.body.textContent;
const title = () => document.querySelector("h1")?.textContent;
const tap = (name: string) => {
  const button = [...document.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === name || b.textContent.startsWith(name));
  if (!button) throw new Error(`no button ${name}`);
  act(() => button.click());
};
/** Touches the middle of a room. One point of the map is one CSS pixel here. */
const touch = ([x, y]: [number, number]) => {
  const map = document.querySelector('[aria-label="Map"]')!;
  act(() => void map.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: (x + 0.5) * 12, clientY: (y + 0.5) * 9 })));
};

beforeEach(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  localStorage.clear();
  vi.restoreAllMocks();
  vi.resetModules();
  vi.useFakeTimers();
  // happy-dom has neither sizes nor canvases
  for (const [side, value] of [
    ["clientWidth", 250],
    ["clientHeight", 190],
  ] as const)
    Object.defineProperty(HTMLElement.prototype, side, { configurable: true, get: () => value });
  const pen: unknown = new Proxy(() => pen, { get: () => pen, set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext = () => pen;
    },
  );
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
  say("status", { stage: "playing", mode: "story" });
  say("map", { seen: "1".repeat(400), teleporters: [], trinkets: [], shows: { teleporters: true, targets: false, trinkets: false } });
  say("run", { deaths: 3, flips: 9, crew, trinkets: [0] });
  at([14, 6], "First");
});

test("a touched room shows its name and deaths, until it is touched again", () => {
  at([15, 6], "Second");
  say("deaths", { rooms: [[6 * 20 + 14, 5]] });
  expect(title()).toBe("Second");
  touch([14, 6]);
  expect(title()).toBe("First");
  expect(seen()).toContain("5 deaths");
  touch([14, 6]);
  expect(title()).toBe("Second");
});
test("walking into another room ends the look at a touched one; news of the same room does not", () => {
  at([15, 6], "Second");
  touch([14, 6]);
  at([15, 6], "Second");
  expect(title()).toBe("First");
  at([16, 6], "Third");
  expect(title()).toBe("Third");
});
test("names outlive the session, a room without one is called after its world", () => {
  say("status", { stage: "playing", mode: "story" }, "b");
  say("map", { seen: "1".repeat(400), teleporters: [], trinkets: [], shows: { teleporters: true, targets: false, trinkets: false } }, "b");
  say("run", { deaths: 0, flips: 0, crew, trinkets: [] }, "b");
  touch([14, 6]);
  expect(title()).toBe("First");
  touch([2, 2]);
  expect(title()).toBe("The other dimension");
});
test("the name of a player-made level's room is not kept for the ship's map", () => {
  say("place", { active: true, name: "Elsewhere", level: "Made Up" });
  expect(localStorage.getItem("vvvvvv.names")).not.toContain("Elsewhere");
});
test("the title screen shows the saves, the final level has no map", () => {
  say("status", { stage: "menu" });
  say("saves", { quick: { seconds: 65, trinkets: 2, crew } });
  expect(seen()).toContain("Quicksave");
  expect(seen()).toContain("1:05");
  say("status", { stage: "playing", mode: "story" });
  say("place", { active: true, final: true, name: "Away" });
  expect(seen()).toContain("Out of range");
});
test("tabs of the last game say so on the title screen; crew and rooms of the ship are not those of a level", () => {
  say("deaths", { rooms: [[6 * 20 + 14, 5]] });
  tap("Stats");
  expect(seen()).toContain("1/20");
  expect(seen()).toContain("Since you loaded");
  say("status", { stage: "playing", mode: "level" });
  say("run", { deaths: 0, flips: 0, crew, trinkets: Array.from({ length: 25 }, (_, i) => i) });
  expect(seen()).toContain("25 trinkets");
  expect(seen()).not.toContain("Since you loaded");
  tap("Crew");
  expect(seen()).toContain("No crew here");
  say("status", { stage: "menu" });
  expect(seen()).toContain("Not playing");
});
test("a flip does not paint the map again, a new trinket does", () => {
  const paints = () =>
    vi
      .mocked(HTMLCanvasElement.prototype.getContext)
      .mock.contexts.filter((c) => (c as Element).closest('[aria-label="Map"]') && !(c as Element).closest("[data-icon]")).length;
  const before = paints();
  expect(before).toBeGreaterThan(0);
  say("run", { deaths: 4, flips: 10, crew, trinkets: [0] });
  expect(paints()).toBe(before);
  say("run", { deaths: 4, flips: 10, crew, trinkets: [0, 1] });
  expect(paints()).toBe(before + 1);
});
test("Hints is off until switched on, and stays on", () => {
  tap("Setup");
  expect(document.querySelector('[role="switch"]')?.getAttribute("aria-checked")).toBe("false");
  tap("Hints");
  expect(localStorage.getItem("vvvvvv.settings")).toContain("true");
});
test("a game that closed is not described as running; the next start begins empty", () => {
  act(() => status("waiting"));
  expect(seen()).toContain("Waiting for VVVVVV");
  tap("Setup");
  expect(seen()).not.toContain("playing");
  act(() => status("connected"));
  say("status", { stage: "starting" }, "c");
  tap("Map");
  expect(seen()).toContain("The game is starting");
});
test("a silent game dims the page and says for how long", () => {
  act(() => status("connected"));
  say("clock", { seconds: 10 });
  act(() => vi.advanceTimersByTime(8000));
  expect(seen()).toContain("No signal for");
});
