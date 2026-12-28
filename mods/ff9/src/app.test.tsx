// @vitest-environment happy-dom
// The whole page, fed line by line as DroidDeck does.
import type { BridgeStatus, DroidDeckBridge } from "@mods/kit";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./app.tsx";
import { mount } from "./companion.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function open() {
  let onMessage = (_: string) => {};
  let onStatus = (_: BridgeStatus) => {};
  const bridge = {
    info: { gameFiles: false },
    onMessage: (fn: typeof onMessage) => (onMessage = fn),
    onStatus: (fn: typeof onStatus) => (onStatus = fn),
    gameFileUrl: (p: string) => `/game/${p}`,
  };
  window.droiddeck = bridge as unknown as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  let seq = 0;
  return {
    say: (t: string, fields: object = {}, version = 1) => act(() => onMessage(JSON.stringify({ t, v: version, session: "one", seq: ++seq, ...fields }))),
    status: (s: BridgeStatus) => act(() => onStatus(s)),
    wait: (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms)),
    text: () => document.body.textContent!,
    tap: (label: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === label)!.click()),
  };
}

test("waiting, connected, quiet, and closed: never an old screen as if it were new", async () => {
  const page = open();
  expect(page.text()).toContain("Waiting for Final Fantasy IX");
  page.status("connected");
  expect(page.text()).toContain("Waiting for Final Fantasy IX"); // no hello yet
  page.say("hello", { mod: "0.1.6" });
  expect(page.text()).toContain("Load your game to begin.");
  page.tap("Setup");
  expect(page.text()).toContain("Version0.1.6");
  await page.wait(9000);
  expect(page.text()).toContain("No signal for 0:0");
  page.say("beat");
  expect(page.text()).not.toContain("No signal");
  page.status("waiting"); // the game closed
  expect(page.text()).toContain("Waiting for Final Fantasy IX");
  expect(page.text()).not.toContain("Version0.1.6");
});

test("the port is taken, or page and DLL are of different versions", () => {
  const page = open();
  page.status("port_busy");
  expect(page.text()).toContain("Another companion is in the way");
  page.status("connected");
  page.say("hello", { mod: "9.0.0" }, 2);
  expect(page.text()).toContain("The companion was updated");
});
