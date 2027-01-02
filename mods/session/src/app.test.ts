// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act, type ReactNode } from "react";
import { beforeEach, expect, test, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// Node has a localStorage of its own that the page's does not replace
const kept = new Map<string, string>();
const storage = new Proxy(
  { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, x: string) => void kept.set(k, x), removeItem: (k: string) => void kept.delete(k) },
  { ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: (_, k) => ({ value: kept.get(String(k)), enumerable: true, configurable: true }) },
);
beforeEach(() => (kept.clear(), vi.resetModules(), vi.stubGlobal("localStorage", storage)));

type Message = { t: string; [key: string]: unknown };
const fixture = (name: string): Message[] =>
  readFileSync(`${import.meta.dirname}/../fixtures/${name}.jsonl`, "utf8").trim().split("\n").map((l) => JSON.parse(l) as Message); // prettier-ignore

/** The whole page, as DroidDeck opens it. */
async function open() {
  let [hear, link] = [(_: string) => {}, (_: string) => {}];
  let seq = 1000;
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); // prettier-ignore
  Object.defineProperty(document, "fonts", { value: { load: async () => [] }, configurable: true });
  Object.assign(window, { droiddeck: { info: {}, onMessage: (fn: typeof hear) => (hear = fn), onStatus: (fn: typeof link) => (link = fn), send: () => true } });
  document.body.innerHTML = '<div id="app"></div>';
  const [{ mount }, { App }, { createElement }] = [await import("./companion.ts"), await import("./app.tsx"), await import("react")];
  await act(async () => mount(createElement(App) as ReactNode));
  const page = {
    say: (...all: Message[]) => act(async () => (link("connected"), all.forEach((m) => hear(JSON.stringify({ v: 1, session: "s1", ...m, seq: seq++ }))))),
    link: (to: string) => act(async () => link(to)),
    tap: (label: string) =>
      act(async () => {
        const all = [...document.querySelectorAll("button")].filter((b) => b.getAttribute("aria-label") === label || b.textContent?.trim() === label);
        if (!all[0]) throw new Error(`no button "${label}"`);
        all[0].click();
      }),
    text: () => document.body.textContent ?? "",
  };
  return page;
}
const MAP = fixture("map");

test("what another page asked to see is of the level it asked in", async () => {
  const page = await open();
  await page.say(...MAP);
  await page.tap("Tasks");
  await page.tap("On the map");
  const card = () => document.querySelector('[aria-label="Close"]') !== null;
  expect(card()).toBe(true);
  await page.say({ t: "place", level: "Mill", name: "The Mill" });
  expect(card()).toBe(false);
});

test("with a kept map it is still said what is wrong", async () => {
  await (await open()).say(...MAP);
  for (const [name, words] of [
    ["unsupported", "supported yet"],
    ["stopped", "has stopped"],
  ] as const) {
    vi.resetModules();
    const page = await open();
    expect(page.text()).not.toContain(words);
    await page.say(...fixture(name));
    for (const tab of ["Map", "Tasks", "Spots"]) (await page.tap(tab), expect(page.text(), `${name} ${tab}`).toContain(words));
  }
  vi.resetModules();
  const page = await open();
  await page.link("port_busy");
  expect(page.text()).toContain("in the way");
});

test("a level without shapes says so, and another level's trouble is not its own", async () => {
  const page = await open();
  const bare = { level: "Bare", boxes: [], green: [] };
  await page.say(...MAP.filter((m) => m.t !== "shapes" && m.t !== "things"), { t: "place", level: "Bare" }, { t: "shapes", ...bare, state: "off", note: "x" });
  expect(page.text()).toContain("could not be read");
  await page.say({ t: "place", level: "Next" });
  expect(page.text()).toContain("one to three minutes");
  await page.say({ t: "shapes", ...bare, level: "Next", state: "done" });
  expect(page.text()).toContain("nothing to draw");
});

test("clearing with the game closed leaves nothing", async () => {
  const page = await open();
  await page.say(...MAP);
  kept.set("session.level.Lost", "{}"); // of a level that is on no shelf
  vi.resetModules();
  const next = await open();
  expect(kept.has("session.level.Lost")).toBe(false);
  await next.say(...MAP);
  await next.link("waiting");
  await next.tap("Setup");
  await next.tap("Clear maps and pins");
  await next.tap("Clear them");
  expect(next.text()).toContain("Cleared");
  await next.tap("Tasks");
  expect(next.text()).toContain("Waiting for");
  expect([...kept.keys()].filter((k) => k.startsWith("session.level") || k === "session.pins")).toEqual([]);
  expect(kept.get("session.book") ?? "{}").toBe("{}");
});
