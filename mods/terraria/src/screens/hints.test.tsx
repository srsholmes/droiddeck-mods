// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { afterEach, expect, test, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const press = (name: string) =>
  act(async () => {
    const button = [...document.querySelectorAll("button")].find((b) => b.textContent!.trim().startsWith(name));
    if (!button) throw new Error(`no button "${name}"`);
    button.click();
  });

/** The whole page, as it is right after installing or with these stored settings, fed with a fixture's messages. */
async function open(fixture: string, settings?: object) {
  const stored = new Map(settings ? [["terraria.settings", JSON.stringify(settings)]] : []);
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value) });
  // The bag draws nothing until it knows its size.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(520);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(280);
  document.body.innerHTML = '<div id="app"></div>';
  const hear: ((line: string) => void)[] = [];
  window.droiddeck = {
    info: { appId: null, id: "test", version: "test", gameFiles: false, commands: false },
    onMessage: (fn) => void hear.push(fn),
    onStatus: (fn) => fn("connected"),
    send: () => false,
    haptic: () => {},
    gameFileUrl: (path) => path,
    readGameFile: () => Promise.reject(new Error("no files")),
  };
  const [{ mount }, { App }] = [await import("../companion.ts"), await import("../app.tsx")];
  await act(async () => mount(<App />));
  const lines = readFileSync(join(import.meta.dirname, `../../fixtures/${fixture}.jsonl`), "utf8")
    .trim()
    .split("\n");
  await act(async () => lines.filter((l) => !l.startsWith('{"tap"')).forEach((l) => hear.forEach((fn) => fn(l))));
}
const page = () => document.body.textContent!;
const HINTS = /Next boss|Suggested|\/ \d+|Suspicious Looking Eye|platform|move in|Demolitionist|Dryad|What makes a room|Not met yet/;

test("with hints off the bosses are those met, without numbers, tips or what comes next", async () => {
  await open("next-eye", { hints: false });
  await press("World");
  expect(page()).toContain("King Slime");
  expect(page()).toContain("Eye of Cthulhu");
  expect(page()).not.toMatch(/Eater of Worlds|Queen Bee|Skeletron/);
  expect(page()).toContain("Nurse, no room");
  expect(page()).not.toMatch(HINTS);
});

test("an old 'Show what is ahead' and clock stay quiet while hints are off", async () => {
  await open("next-not-met", { hints: false, ahead: true, clock: true });
  await press("World");
  expect(page()).not.toMatch(HINTS);
  expect(page()).not.toContain("Eater of Worlds");
  await press("Hints are off");
  expect(page()).toContain("Eater of Worlds");
  expect(page()).toContain("2 more would move in");
});

test("with hints off crafting is the game's list, not what is better than yours", async () => {
  await open("craft-usual", { hints: false });
  await press("Bag");
  await press("Craft here");
  expect(page()).toContain("Gold Pickaxe");
  expect(page()).not.toMatch(/Better than yours|→/);
});

test("as installed the hints are there, but nothing not met is named", async () => {
  await open("next-not-met");
  await press("Next");
  expect(page()).toMatch(/Next boss|Not met yet/);
  expect(page()).not.toContain("Eater of Worlds");
  await press("Setup");
  const pressed = [...document.querySelectorAll("button")].filter((b) => /^(Hints|Show what is ahead|Always show the time)/.test(b.textContent!.trim()));
  expect(pressed.map((b) => b.getAttribute("aria-checked") ?? b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
  await press("Hints");
  await press("World");
  expect(page()).not.toMatch(HINTS);
});

test("as installed the next boss has numbers, and crafting says what is better", async () => {
  await open("craft-usual");
  await press("Next");
  expect(page()).toMatch(/Next boss/);
  expect(page()).toContain("Suspicious Looking Eye");
  await press("Bag");
  await press("Craft here");
  expect(page()).toContain("pickaxe 40% → 55%");
});
