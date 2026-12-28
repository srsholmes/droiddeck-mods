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

/** Stands for the canvas, which there is none of here: says what it was asked to draw. */
vi.mock("../parts/map-view.tsx", () => ({
  MapView: ({ whole, parts }: { whole: boolean; parts?: Record<string, string> }) =>
    `${whole ? "all rooms" : "seen rooms"}, ${parts ? `parts of ${Object.keys(parts).join()}` : "in full"}`,
}));

const press = (name: string) =>
  act(async () => {
    const button = [...document.querySelectorAll("button")].find((b) => b.textContent!.trim().startsWith(name));
    if (!button) throw new Error(`no button "${name}"`);
    button.click();
  });

/** The whole page, as it is right after installing or with these stored settings, fed with a fixture's messages. */
async function open(fixture: string, settings?: object, change = (line: string) => line) {
  const stored = new Map(settings ? [["celeste.settings", JSON.stringify(settings)]] : []);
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
  await act(async () => lines.filter((l) => !l.startsWith('{"tap"')).forEach((l) => hear.forEach((fn) => fn(change(l)))));
  return stored;
}
const page = () => document.body.textContent!;
const labels = () => [...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")!);

test.each(["berries-usual", "berries-long-chapter", "berries-none-here"])("%s: by default only what you found", async (fixture) => {
  await open(fixture);
  await press("Berries");
  expect(labels().join("\n")).not.toMatch(/missing|not found/);
  expect(page()).not.toMatch(/Further on|Tap an empty one|No strawberries grow/);
  expect(page()).toContain("Hints are off");
});

test("the total shows only where the game's journal tells it: after the A-side", async () => {
  await open("berries-long-chapter");
  await press("Berries");
  expect(page()).toContain("6 found");
  expect(page()).not.toMatch(/\d of \d/);
  await press("Map");
  expect(labels()).toContain("6 strawberries");
  await open("berries-usual");
  await press("Berries");
  expect(page()).toContain("9 of 20 found");
});

test("no tip and no whole map, whatever was stored before there was a hints switch", async () => {
  await open("map-stuck", { whole: true, tips: true });
  expect(page()).not.toContain("Stuck?");
  expect(page()).toContain("seen rooms");
  await press("Berries");
  expect(page()).not.toContain("Unravelling");
  await press("Hints are off");
  expect(page()).toContain("Unravelling");
  expect(labels().join("\n")).toContain("missing. Show its room");
  await press("Map");
  expect(page()).toContain("Stuck?");
  expect(page()).toContain("all rooms");
});

test("the journal gives no total and no 'all found' before the A-side is done", async () => {
  const lineOf = (name: string) => [...document.querySelectorAll("li")].find((li) => li.textContent!.includes(name))!.textContent;
  await open("journal-usual");
  await press("Journal");
  expect(lineOf("Forsaken City")).toContain("/20");
  const open_ = JSON.parse(
    readFileSync(join(import.meta.dirname, "../../fixtures/journal-usual.jsonl"), "utf8")
      .split("\n")
      .find((l) => l.includes('"t":"journal"'))!,
  ).chapters.find((c: { name?: string; interlude: boolean; done: boolean[] }) => c.name && !c.interlude && !c.done[0]);
  expect(open_).toBeDefined();
  expect(lineOf(open_.name)).not.toContain("/");
});

test("a large room opens as you walk it, and what you saw is kept; with hints it shows in full", async () => {
  const stored = await open("map-large-room");
  expect(page()).toContain("seen rooms, parts of");
  const { parts } = JSON.parse(stored.get("celeste.rooms.0")!);
  expect(parts["3/0"]["09-b"]).toMatch(/^[\w-]+$/);
  await press("Setup");
  await press("Hints");
  await press("Map");
  expect(page()).toContain("seen rooms, in full");
});

test("a finished chapter without berries says so, instead of 0 of 0", async () => {
  const finished = (line: string) => {
    const message = JSON.parse(line);
    if (message.t === "chapter") return JSON.stringify({ ...message, sections: message.sections.map((s: object) => ({ ...s, berries: [] })) });
    if (message.t === "journal") for (const c of message.chapters) c.done[0] = true;
    return JSON.stringify(message);
  };
  await open("berries-usual", undefined, finished);
  expect(labels().join("\n")).not.toContain("strawberries");
  await press("Berries");
  expect(page()).toContain("No strawberries grow");
  expect(page()).not.toMatch(/\d of \d/);
});
