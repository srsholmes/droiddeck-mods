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
  const stored = new Map(settings ? [["dont-starve.settings", JSON.stringify(settings)]] : []);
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
const ADVICE = /Dark in|No light|torch still|needs \d|Eat |days? left|min left|days? of food|crock pot|Prepare|Low health|Find 1|All is well|rotten/;

test.each(["day", "dusk-no-light", "in-trouble", "night", "winter-freezing", "second-year", "caves", "food-day", "food-one-more"])(
  "%s: by default nothing says what to do or what comes",
  async (fixture) => {
    await open(fixture);
    expect(page()).toContain("Setup"); // the page is there
    expect(page()).not.toMatch(ADVICE);
    await press("Food");
    expect(page()).not.toMatch(ADVICE);
    expect(page()).toContain("Hints are off");
  },
);

test("with hints on the advice, the season and the dishes are there", async () => {
  await open("dusk-no-light", { hints: true });
  expect(page()).toContain("Dark in");
  expect(page()).toContain("Prepare");
  await press("Food");
  expect(page()).toMatch(/3 days ?of food on you/);
  expect(page()).toContain("Best in the crock pot");
});

test("turning hints off closes the packing list", async () => {
  await open("day", { hints: true });
  await press("Summer");
  expect(page()).toContain("A new season in");
  await press("Setup");
  await act(async () => document.querySelector<HTMLElement>("[role=switch]")!.click());
  await press("Now");
  expect(page()).not.toMatch(/new season|Prepare/);
});
