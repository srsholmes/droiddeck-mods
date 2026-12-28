// @vitest-environment happy-dom
import { defineProtocol, v, type BridgeStatus, type DroidDeckBridge } from "@mods/kit";
import { createCompanion } from "@mods/kit/react";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { clock, LinkGate, linkWords } from "./index.ts";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const { mount, useLink } = createCompanion(defineProtocol({ version: 1, topics: { run: v.object({ life: v.number() }) } }));
const App = () => (
  <LinkGate link={useLink()} game="Celeste" log="companion.log">
    <p>the page</p>
  </LinkGate>
);

function open() {
  let onMessage = (_: string) => {};
  let onStatus = (_: BridgeStatus) => {};
  window.droiddeck = { onMessage: (fn) => (onMessage = fn), onStatus: (fn) => (onStatus = fn) } as Partial<DroidDeckBridge> as DroidDeckBridge;
  document.body.innerHTML = '<div id="app"></div>';
  act(() => mount(<App />));
  return {
    say: (version = 1) => act(() => onMessage(JSON.stringify({ t: "beat", v: version, session: "a", seq: 1 }))),
    status: (s: BridgeStatus) => act(() => onStatus(s)),
    wait: (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000)),
    text: () => document.body.textContent!,
  };
}

test("seconds as minutes", () => {
  expect([6, 65, 605.4].map(clock)).toEqual(["0:06", "1:05", "10:05"]);
});

test("a taken port and a waiting game come before anything else", () => {
  expect(linkWords("port_busy", "Celeste", { otherVersion: true })?.kind).toBe("busy");
  expect(linkWords("waiting", "Celeste", { otherVersion: true })).toMatchObject({ kind: "waiting", title: "Waiting for Celeste" });
  expect(linkWords("stale", "Celeste", { otherVersion: true })?.kind).toBe("other-version");
  expect(linkWords("connected", "Celeste")).toBeUndefined();
});

test("a long wait names the log file, when there is one", () => {
  expect(linkWords("waiting", "Celeste", { seconds: 119, start: "Load a save.", log: "a.log" })?.text).toBe("Load a save.");
  expect(linkWords("waiting", "Celeste", { seconds: 120, start: "Load a save.", log: "a.log" })?.text).toContain("a.log");
  expect(linkWords("waiting", "Celeste", { seconds: 500, start: "Load a save." })?.text).toBe("Load a save.");
});

test("the gate: waiting, the page, silence that counts, and back", async () => {
  const { say, status, wait, text } = open();
  expect(text()).toContain("Waiting for Celeste");
  await wait(121);
  expect(text()).toContain("companion.log");
  status("connected");
  say();
  expect(text()).toBe("the page");
  await wait(7);
  expect(text()).toBe("the pageNo signal for 0:06");
  await wait(60);
  expect(text()).toBe("the pageNo signal for 1:06");
  say();
  expect(text()).toBe("the page");
  await wait(7);
  expect(text()).toContain("0:06");
  status("port_busy");
  expect(text()).toContain("Another companion is in the way");
});

test("the gate says when page and game side differ, until they agree", () => {
  const { say, status, text } = open();
  status("connected");
  say(2);
  expect(text()).toBe("The companion was updatedClose the game and start it again.");
  say(1);
  expect(text()).toBe("the page");
});
