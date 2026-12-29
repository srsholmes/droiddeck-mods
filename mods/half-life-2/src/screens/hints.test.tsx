// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { afterEach, expect, test, vi } from "vitest";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

const press = (name: string) =>
  act(async () => {
    const button = [...document.querySelectorAll("button")].find((b) => b.textContent!.trim().startsWith(name));
    if (!button) throw new Error(`no button "${name}"`);
    button.click();
  });

/** The whole page, as it is right after installing or with these stored settings, fed with a fixture's messages. */
async function open(fixture: string, settings?: object) {
  vi.resetModules();
  const stored = new Map(settings ? [["half-life-2.settings", JSON.stringify(settings)]] : []);
  vi.stubGlobal("localStorage", { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => void stored.set(key, value) });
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

test.each(["chapter", "chapter-all-found", "chapter-no-caches", "chapter-no-list-yet", "chapter-hint"])(
  "%s: by default only what you found",
  async (fixture) => {
    await open(fixture);
    await press("Chapter");
    expect(page()).toMatch(/lambda caches? found in this chapter/);
    expect(page()).not.toMatch(/of \d+ lambda|No lambda caches|nearest|straight line|Got it|Undo/);
    expect(page()).toContain("of 45 in all"); // the game's own achievement counts these
    expect(page()).toContain("Hints are off");
  },
);

test("no tip for the gun in hand until hints are on", async () => {
  await open("suit-danger");
  expect(page()).toContain("Health");
  expect(page()).not.toMatch(/Tip|dry|Empty/);
  await press("Setup");
  await act(async () => document.querySelector<HTMLElement>("[role=switch]")!.click());
  await press("Suit");
  expect(page()).toContain("Tip");
});

test("by default the ammo you never carried leaves no blank", async () => {
  await open("suit-early");
  expect(document.querySelectorAll("li[aria-hidden]")).toHaveLength(0);
  await open("suit-early", { hints: true });
  expect(document.querySelectorAll("li[aria-hidden]").length).toBeGreaterThan(0);
});

test("with hints on the nearest cache can be asked for", async () => {
  await open("chapter-hint", { hints: true });
  await press("Chapter");
  expect(page()).toMatch(/of \d+ lambda caches found/);
  await press("How far is the nearest?");
  expect(page()).toContain("in a straight line");
});
