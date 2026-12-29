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
  const sent: { c: string; args: object }[] = [];
  const bridge = {
    info: { gameFiles: false },
    onMessage: (fn: typeof onMessage) => (onMessage = fn),
    onStatus: (fn: typeof onStatus) => (onStatus = fn),
    gameFileUrl: (p: string) => `/game/${p}`,
    send: (line: string) => sent.push(JSON.parse(line)) > 0,
  };
  window.droiddeck = bridge as unknown as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  let seq = 0;
  return {
    say: (t: string, fields: object = {}, version = 1) => act(() => onMessage(JSON.stringify({ t, v: version, session: "one", seq: ++seq, ...fields }))),
    status: (s: BridgeStatus) => act(() => onStatus(s)),
    wait: (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms)),
    sent: () => sent.splice(0).map(({ c, args }) => `${c} ${JSON.stringify(args)}`),
    press: (start: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent!.startsWith(start))!.click()),
    text: () => document.body.textContent!,
    tap: (label: string) => act(() => [...document.querySelectorAll("button")].find((b) => b.textContent === label)!.click()),
  };
}

test("waiting, connected, quiet, and closed: never an old screen as if it were new", async () => {
  const page = open();
  expect(page.text()).toContain("Waiting for Final Fantasy IX");
  page.status("connected");
  expect(page.text()).toContain("Waiting for Final Fantasy IX"); // no hello yet
  page.say("hello", { mod: "0.1.7" });
  expect(page.text()).toContain("Load your game to begin.");
  page.tap("Setup");
  expect(page.text()).toContain("Version0.1.7");
  await page.wait(9000);
  expect(page.text()).toContain("No signal for 0:0");
  page.say("beat");
  expect(page.text()).not.toContain("No signal");
  page.status("waiting"); // the game closed
  expect(page.text()).toContain("Waiting for Final Fantasy IX");
  expect(page.text()).not.toContain("Version0.1.7");
});

test("the port is taken, or page and DLL are of different versions", () => {
  const page = open();
  page.status("port_busy");
  expect(page.text()).toContain("Another companion is in the way");
  page.status("connected");
  page.say("hello", { mod: "9.0.0" }, 2);
  expect(page.text()).toContain("The companion was updated");
});

test("reading the party stopped for good: the old one is not shown as if it were live", () => {
  const page = open();
  const status = { screen: "field", party: "ok", battle: "ok", art: "ok", slowestMs: 1 };
  page.status("connected");
  page.say("hello", { mod: "0.1.7" });
  page.say("status", status);
  page.say("party", { members: [{ id: 1, name: "Vivi", face: "face01", level: 9, learns: true, gear: [], spares: [] }] });
  page.tap("Party");
  expect(page.text()).toContain("Vivi");
  page.say("status", { ...status, party: "off", error: "party: broken" });
  expect(page.text()).not.toContain("Vivi");
  expect(page.text()).toContain("Party unknown");
});

test("boosters: nothing is sent before a tap, and the game says what is on", () => {
  const page = open();
  page.status("connected");
  page.say("hello", { mod: "0.1.8" });
  page.tap("Boost");
  expect(page.text()).toContain("One moment");
  const can = ["speed", "calm", "abilities", "level"];
  page.say("boosters", { state: "ok", speed: 3, on: [], can });
  expect(page.sent()).toEqual([]);
  page.press("Speed x3");
  page.press("Level 99");
  page.press("9999 damage"); // not possible now
  expect(page.sent()).toEqual(['boost {"name":"speed","on":true}', 'ask {"name":"level"}']);
  expect(document.querySelector('[aria-pressed="true"]')).toBeNull(); // not before the game says so
  page.say("boosters", { state: "ok", speed: 3, on: ["speed", "abilities"], can });
  expect(document.querySelectorAll('[aria-pressed="true"]')).toHaveLength(2);
  page.press("Speed x3");
  page.press("Abilities");
  expect(page.sent()).toEqual(['boost {"name":"speed","on":false}', 'boost {"name":"abilities","on":false}']);
  page.tap("Party");
  expect(page.text()).toContain("On"); // the tab keeps saying it
  page.say("boosters", { state: "off", on: [], can: [] });
  page.tap("Boost");
  expect(page.text()).toContain("No boosters");
});
