// @vitest-environment happy-dom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterEach, expect, test } from "vitest";
import { App } from "./app.tsx";
import { mount } from "./companion.ts";
import { change } from "./settings.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => act(() => change({ hints: true })));

const FIXTURES = join(import.meta.dirname, "../fixtures");
const names = readdirSync(FIXTURES)
  .filter((f) => !f.startsWith("nohints-"))
  .map((f) => f.replace(".jsonl", ""));

/** Everything a situation sends, without its taps. The text leaves out the switch, which has to say what it adds. */
function play(name: string) {
  let say = (_: string) => {};
  let status = (_: BridgeStatus) => {};
  window.droiddeck = {
    onMessage: (fn) => (say = fn),
    onStatus: (fn) => (status = fn),
    gameFileUrl: (p) => p,
    readGameFile: () => Promise.reject(new Error("no game files")),
  } as Partial<DroidDeckBridge> as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  const lines = readFileSync(join(FIXTURES, `${name}.jsonl`), "utf8").split("\n");
  act(() => {
    status("connected");
    for (const line of lines) if (line.includes('"t":')) say(line);
  });
  const read = () => {
    const copy = document.body.cloneNode(true) as HTMLElement;
    copy.querySelector("[aria-pressed]")?.parentElement?.remove();
    return copy.textContent!;
  };
  const tap = (text: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === text)!.click());
  return { read, tap };
}

const HINTS = /evol|ready|need|chest|swarm|surround|ahead|our pick|toward|goes with|makes|closest/i;

test.each(names)("%s: no hint with hints off", (name) => {
  act(() => change({ hints: false }));
  const { read } = play(name);
  expect(read()).toMatch(/Weapons|Level up!|Vampire Survivors/);
  expect(read()).not.toMatch(HINTS);
  expect(document.querySelector(".window-gold, .chest")).toBeNull();
});

test("as installed: evolutions, the plan of the stage and our pick", () => {
  const { read, tap } = play("run-ready");
  expect(read()).toContain("is ready");
  tap("Ahead");
  expect(read()).toContain("can evolve a weapon");
  expect(play("level-up").read()).toContain("Helps most (our pick)");
});

test("the switch in Setup turns hints off", () => {
  const { read, tap } = play("run-ready");
  tap("Setup");
  tap("Hints: on");
  tap("Build");
  expect(read()).not.toMatch(HINTS);
});

test("hints that go off while Ahead is open leave the build, with its tab lit", () => {
  const { read, tap } = play("run-ready");
  const lit = () => document.querySelector("nav [aria-current], nav [aria-selected=true], [role=tablist] [aria-selected=true]")?.textContent;
  tap("Ahead");
  expect(lit()).toBe("Ahead");
  act(() => change({ hints: false }));
  expect(read()).not.toMatch(HINTS);
  expect(lit()).toBe("Build");
});
