// @vitest-environment happy-dom
// What the whole page tells as it opens, and with Hints on, from the fixtures.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const FIXTURES = join(import.meta.dirname, "../fixtures");
const KEY = "ff9.settings";

let stored: Map<string, string>;
beforeEach(() => {
  // Each page starts with an empty storage of its own: some versions of Node bring one that lasts.
  stored = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A freshly started page that has heard everything in a fixture, without its taps. */
async function open(fixture: string) {
  vi.resetModules();
  const [{ mount }, { App }] = [await import("./companion.ts"), await import("./app.tsx")];
  let onMessage = (_: string) => {};
  let onStatus = (_: BridgeStatus) => {};
  window.droiddeck = {
    info: { gameFiles: false },
    onMessage: (fn: typeof onMessage) => (onMessage = fn),
    onStatus: (fn: typeof onStatus) => (onStatus = fn),
    gameFileUrl: (p: string) => `/game/${p}`,
  } as unknown as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  act(() => onStatus("connected"));
  const lines = readFileSync(join(FIXTURES, `${fixture}.jsonl`), "utf8")
    .trim()
    .split("\n");
  for (const line of lines) if (!("tap" in JSON.parse(line))) act(() => onMessage(line));
  return {
    text: () => document.body.textContent!,
    tap: (label: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === label)!.click()),
  };
}

const HINTS = /weak|No effect|Halves|Heals from|Level|Game data|steal|work|Guide tip|Best move|\d in \d|Every time|Teaches|Swap|Put this on/i;
const fights = readdirSync(FIXTURES)
  .filter((f) => /^(boss|fight|turn)/.test(f) && !f.includes("hints-off"))
  .map((f) => f.replace(".jsonl", ""));

test.each(fights)("%s: as it opens, a fight tells nothing the game has not shown", async (fixture) => {
  const page = await open(fixture);
  expect(page.text()).toMatch(fixture === "fight-targets-gone" ? /Hints are off.*No target right now/ : /Hints are off.*MP \d+/);
  expect(page.text()).not.toMatch(HINTS);
});

test("Hints brings a fight as it was, without the best move, and is remembered", async () => {
  let page = await open("fight-weakness");
  expect(page.text()).toContain("Ironite");
  page.tap("Hints are off");
  expect(page.text()).toMatch(/Level 11.*Weak to Ice, Wind.*No effect Earth.*Hi-Potion6 in 10/);
  expect(page.text()).toContain("Best moveoff");
  expect(page.text()).not.toMatch(/Hints are off|Blizzara/);
  page = await open("fight-weakness"); // started again
  expect(page.text()).toContain("Weak to Ice, Wind");
  page.tap("Best moveoff");
  expect(page.text()).toMatch(/Best move now.*Blizzara/);
});

test("choices from before the switch came do not turn hints on", async () => {
  stored.set(KEY, '{"bestMove":true,"advice":"all","story":"all"}');
  const page = await open("boss-steal-first");
  expect(page.text()).toContain("Beatrix");
  expect(page.text()).not.toMatch(HINTS);
  page.tap("Hints are off");
  expect(page.text()).toMatch(/Steal first.*Chain Plate.*You cannot beat her/);
});

test("two of a name are counted, however they differ", async () => {
  const page = await open("fight-two-alike");
  expect(page.text()).toContain("Serpion × 2");
});

test("Party says what is learned; what to put on or swap is a hint", async () => {
  const page = await open("between-fights");
  page.tap("Party");
  page.tap("QQuina");
  expect(page.text()).toMatch(/High TideLearned/);
  expect(page.text()).not.toMatch(/Leather Hat|Put this on|Safe to swap/);
  page.tap("Setup");
  expect(page.text()).not.toMatch(/Best move|Advice|Story/);
  page.tap("On");
  expect(page.text()).toMatch(/Best move.*Advice.*Story/);
  page.tap("Party");
  page.tap("QQuina");
  expect(page.text()).toMatch(/Leather Hat.*Put this on.*High TideSafe to swap/);
});

test("a move that takes HP says so", async () => {
  stored.set(KEY, '{"hints":true,"bestMove":true}');
  const page = await open("turn-costs-hp");
  expect(page.text()).toMatch(/Steiner's turn · Best move.*Darkside.*−398 HP, from Blood Sword/i);
  expect(page.text()).not.toContain("0 MP");
});
