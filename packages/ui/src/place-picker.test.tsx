// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { defineProtocol, v, type DroidDeckBridge } from "@mods/kit";
import { createCompanion, createPlaces, TELL_MS } from "@mods/kit/react";
import { PlacePicker } from "./index.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const parts = { health: ["both", "top", "bottom"], map: ["both", "top"] } as const;
const labels = { health: "Health", map: "Map" };

test("each part starts with its first choice, remembers the player's, and ignores one that is not offered", () => {
  const first = createPlaces("a.places", parts);
  expect(first.get()).toEqual({ health: "both", map: "both" });
  first.move("health", "bottom");
  first.move("map", "bottom" as never); // the game cannot hide its map
  expect(createPlaces("a.places", parts).get()).toEqual({ health: "bottom", map: "both" });
  localStorage.setItem("a.places", '{"health":"left","map":"bottom","gone":"top"}');
  expect(createPlaces("a.places", parts).get()).toEqual({ health: "both", map: "both" });
});

test("a tap moves one part and leaves the others; the game is told at once, again and again, and after a restart", () => {
  const sent: string[][] = [];
  let line = (_: string) => {};
  let status = (_: "connected" | "waiting") => {};
  const bridge = {
    onMessage: (fn: typeof line) => void (line = fn),
    onStatus: (fn: typeof status) => void (status = fn),
    send: (text: string) => (sent.push((JSON.parse(text) as { args: { parts: string[] } }).args.parts), true),
  } as unknown as DroidDeckBridge;
  Object.assign(window, { droiddeck: bridge });
  document.body.innerHTML = '<div id="app"></div>';

  const { mount, useTellGame } = createCompanion(defineProtocol({ version: 1, topics: {}, commands: { hide: v.object({ parts: v.array(v.string()) }) } }));
  const places = createPlaces("a.places", parts);
  function Page() {
    useTellGame("hide", { parts: places.useHiddenAbove() });
    return (
      <>
        {places.useOnPage("health") && <i id="health" />}
        {places.useOnPage("map") && <i id="map" />}
        <PlacePicker places={places} labels={labels} />
      </>
    );
  }
  const shown = () => [...document.querySelectorAll("i")].map((el) => el.id);
  const tap = (part: string, place: string) =>
    act(() => [...document.querySelectorAll<HTMLButtonElement>(`[aria-label="${part}"] button`)].find((b) => b.textContent === place)!.click());
  const said = () => sent.splice(0);
  const beat = (session: string) => act(() => line(JSON.stringify({ t: "beat", v: 1, session, seq: 1 })));

  act(() => mount(<Page />));
  expect(document.querySelectorAll("button")).toHaveLength(5);
  expect(said()).toEqual([]); // nobody to tell yet
  act(() => status("connected"));
  beat("one");
  expect(said().at(-1)).toEqual([]); // nothing to hide, and the game side should know that too

  tap("Health", "Bottom");
  expect([said(), shown()]).toEqual([[["health"]], ["health", "map"]]);
  tap("Map", "Top");
  expect([said(), shown()]).toEqual([[], ["health"]]);
  tap("Health", "Top");
  expect([said(), shown()]).toEqual([[[]], []]);
  tap("Health", "Bottom");
  said();

  act(() => void vi.advanceTimersByTime(TELL_MS));
  expect(said()).toEqual([["health"]]);
  beat("two");
  expect(said()).toEqual([["health"]]);
  act(() => status("waiting"));
  act(() => void vi.advanceTimersByTime(TELL_MS * 2));
  expect(said()).toEqual([]);
});
