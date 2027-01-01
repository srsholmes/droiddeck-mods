// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { expect, test } from "vitest";
import { App } from "./app.tsx";
import { mount } from "./companion.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/** What the game sent in a real run as its chest of 10:00 held the Holy Wand, and 17 seconds later as the chest closed. */
const lines = readFileSync(join(import.meta.dirname, "../fixtures/run-chest-open.jsonl"), "utf8")
  .split("\n")
  .filter((l) => l.includes('"t":'));
const CLOSED =
  '{"t":"build","v":1,"session":"a","seq":9,"weapons":[[7,8],[9,8],[3,8],[2,1]],"passives":[[52,4],[59,3],[53,5],[56,1]],"weaponSlots":6,"passiveSlots":6}';

test("the page does not tell what is in a chest before it closes", () => {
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
  act(() => status("connected"));
  const send = (line: string) => act(() => say(line));
  const read = () => document.body.textContent!;

  lines.slice(0, -1).forEach(send);
  const before = read();
  expect(before).toContain("Holy Wand");
  send(lines.at(-1)!);
  expect(read()).toBe(before);
  send(CLOSED);
  expect(read()).not.toBe(before);
  expect(read()).not.toContain("Holy Wand");
});
