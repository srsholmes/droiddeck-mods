// @vitest-environment happy-dom
import { act } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../app.tsx";
import { mount } from "../companion.ts";
import type { Entry, Ship, Status } from "../protocol.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/** A canvas that takes every call and draws nothing. */
const paper: unknown = new Proxy(() => paper, { get: (_, key) => (key === "width" ? 10 : key === Symbol.toPrimitive ? () => 0 : paper), set: () => true });
const box = { left: 0, top: 0, width: 538, height: 319 };
let send: (topic: string, data: object) => void;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() => paper) as never);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(box.width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(box.height);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(box as DOMRect);
  HTMLElement.prototype.setPointerCapture = () => {};
  Object.defineProperty(document, "fonts", { configurable: true, value: { ready: Promise.resolve() } });
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => setTimeout(fn, 0));
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  vi.stubGlobal("Path2D", class {});
  document.body.innerHTML = `<div id="app"></div>`;
  let hear: (line: string) => void;
  let seq = 0;
  Object.assign(window, {
    droiddeck: { onMessage: (fn: typeof hear) => (hear = fn), onStatus: (fn: (s: string) => void) => fn("connected"), gameFileUrl: (path: string) => path },
  });
  act(() => mount(<App />));
  send = (t, data) => act(() => hear(JSON.stringify({ t, v: 1, session: "s", seq: ++seq, ...data })));
});

const parts = (off?: string): Status["parts"] =>
  Object.fromEntries(["log", "suit", "ship", "sky", "clock", "pictures"].map((p) => [p, p === off ? "off" : "ok"]));
const ship = (damaged: Ship["damaged"]): Ship => ({ state: "ok", aboard: false, reactor: false, noPower: false, damaged });
const card = (id: string, name: string, x: number, body: string, order: number): Entry => ({
  ...{ id, name, x, y: 0, body, order, size: 1, state: "visited", color: "#8899AA", unread: false, more: false, facts: [`About ${name}`] },
});
const log = {
  entries: [card("E1", "Old Mill", 0, "B1", 1), card("E2", "New Barn", 2000, "B2", 2)],
  links: [],
  bodies: [
    { id: "B1", name: "Bakery", state: "visited", unread: false },
    { id: "B2", name: "Quarry", state: "visited", unread: false },
  ],
};
const settle = () => act(() => new Promise((r) => setTimeout(r, 30)));
const button = (name: string) => {
  const found = [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent!.trim()).startsWith(name));
  if (!found) throw new Error(`no button ${name} in: ${document.body.textContent}`);
  return found;
};
const press = async (name: string) => {
  act(() => button(name).click());
  await settle();
};
const touch = async (...points: [number, number][]) => {
  const map = document.querySelector("[aria-label='Rumour map']")!;
  const at = (type: string, [clientX, clientY]: [number, number]) =>
    act(() => void map.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX, clientY })));
  at("pointerdown", points[0]!);
  for (const p of points.slice(1)) at("pointermove", p);
  at("pointerup", points.at(-1)!);
  await settle();
};
const heading = () => document.querySelector("h1")?.textContent;

test("closing a card leaves the map where the finger left it", async () => {
  send("status", { stage: "playing", parts: parts(), slowest: {} });
  send("log", log);
  await settle();
  // From the newest card in the middle to the old one, 2000 units to its left at 1.5 px each.
  await touch([10, 150], [1510, 150], [3010, 150]);
  await touch([269, 159]);
  expect(heading()).toBe("Old Mill");
  await press("Close");
  await touch([269, 159]);
  expect(heading()).toBe("Old Mill");
});

test("closing a card leaves the chosen planet chosen", async () => {
  send("status", { stage: "playing", parts: parts(), slowest: {} });
  send("log", log);
  act(() => [...document.querySelectorAll<HTMLElement>("[role=tab]")].find((t) => t.textContent === "Planets")!.click());
  await press("Quarry");
  expect(heading()).toBe("Quarry");
  await press("New Barn");
  await press("Close");
  expect(heading()).toBe("Quarry");
});

test("the dot for a damaged ship is there while playing only", () => {
  const dot = () => button("Ship").querySelector("i") !== null;
  send("ship", ship([{ name: "Landing Gear", kind: "part" }]));
  send("status", { stage: "playing", parts: parts(), slowest: {} });
  expect(dot()).toBe(true);
  for (const stage of ["title", "loading", "elsewhere"]) {
    send("status", { stage, parts: parts(), slowest: {} });
    expect(dot()).toBe(false);
  }
});

test("without a readable log the ship is still shown, and Planets says why it is empty", async () => {
  send("status", { stage: "playing", parts: parts("log"), slowest: {} });
  send("suit", { wearing: true, oxygen: 0.5, leak: false, refilling: false });
  send("ship", ship([]));
  await press("Ship");
  expect(document.body.textContent).toContain("Nothing broken.");
  expect(document.querySelector("[aria-label=Oxygen]")).not.toBeNull();
  // Also when a map from before the failure is still there: it no longer moves.
  send("log", log);
  send("sky", { bodies: [{ id: "B1", x: 1, y: 2 }] });
  for (const tab of ["Planets", "Log"]) {
    await press(tab);
    expect(document.body.textContent).toContain("Not in this version");
  }
});

test("a failing reactor is stated, without advice", async () => {
  send("status", { stage: "playing", parts: parts(), slowest: {} });
  send("log", log);
  send("ship", { ...ship([]), reactor: true });
  await settle();
  await press("Ship");
  expect(document.body.textContent).toContain("The reactor is failing.");
  expect(document.body.textContent).not.toMatch(/leave/i);
});
