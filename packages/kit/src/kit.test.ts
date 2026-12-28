import { expect, test, vi } from "vitest";
import { createStore, defineProtocol, v, type DroidDeckBridge, type BridgeStatus } from "./index.ts";

const protocol = defineProtocol({
  version: 1,
  topics: { run: v.object({ life: v.number() }), boss: v.object({ id: v.string() }) },
  commands: { pin: v.object({ item: v.string() }) },
});

function setup() {
  let onMessage = (_: string) => {};
  let onStatus = (_: BridgeStatus) => {};
  const sent: string[] = [];
  let time = 0;
  const bridge = {
    onMessage: (fn) => (onMessage = fn),
    onStatus: (fn) => (onStatus = fn),
    send: (t) => (sent.push(t), true),
  } as Partial<DroidDeckBridge> as DroidDeckBridge;
  const store = createStore(protocol, bridge, { now: () => time });
  const say = (o: object) => onMessage(JSON.stringify({ v: 1, session: "a", seq: 1, ...o }));
  return { store, say, sent, raw: (s: string) => onMessage(s), status: (s: BridgeStatus) => onStatus(s), at: (t: number) => (time = t) };
}

test("keeps the latest state per topic and leaves other topics' identity alone", () => {
  const { store, say } = setup();
  say({ t: "run", life: 100 });
  const run = store.getSnapshot().topics.run;
  say({ t: "boss", id: "Concierge" });
  expect(store.getSnapshot().topics.run).toBe(run);
  say({ t: "run", life: 40 });
  expect(store.getSnapshot().topics.run?.life).toBe(40);
  store.dispose();
});

test("a new session forgets the old one, even when it starts with a heartbeat", () => {
  const { store, say } = setup();
  say({ t: "run", life: 100 });
  say({ t: "beat", session: "b" });
  expect(store.getSnapshot()).toMatchObject({ session: "b", topics: {} });
  store.dispose();
});

test("bad lines are dropped and named, never shown", () => {
  const { store, say, raw } = setup();
  say({ t: "run", life: 100 });
  raw("{oops");
  say({ t: "run", life: "lots" });
  say({ t: "nope" });
  say({ t: "toString" });
  say({ t: "run", life: 5, v: 2 });
  expect(store.getSnapshot().topics.run?.life).toBe(100);
  expect(store.errors).toHaveLength(5);
  expect(store.errors[1]).toContain("run: life");
  expect(store.getSnapshot().lastError).toContain("version 2");
  store.dispose();
});

test("the last error goes away when its topic is readable again, or the game restarts", () => {
  const { store, say, raw } = setup();
  const error = () => store.getSnapshot().lastError;
  say({ t: "run", life: "lots" });
  say({ t: "boss", id: "x" });
  expect(error()).toContain("run: life");
  say({ t: "run", life: 1 });
  expect(error()).toBeUndefined();
  raw("{oops");
  say({ t: "beat" });
  expect(error()).toBeUndefined();
  say({ t: "run", life: "lots" });
  say({ t: "beat", session: "b" });
  expect(error()).toBeUndefined();
  expect(store.errors).toHaveLength(3);
  store.dispose();
});

test("a game side with another protocol version is told apart from a broken line", () => {
  const { store, say, status } = setup();
  const other = () => store.getSnapshot().otherVersion;
  say({ t: "run", life: "lots" });
  expect(other()).toBe(false);
  say({ t: "beat", v: 2 });
  expect(other()).toBe(true);
  say({ t: "beat" });
  expect(other()).toBe(false);
  say({ t: "beat", v: 2 });
  status("waiting");
  expect(other()).toBe(false);
  store.dispose();
});

test("goes stale when heartbeats stop, and recovers", () => {
  vi.useFakeTimers();
  const { store, say, status, at } = setup();
  status("connected");
  say({ t: "beat" });
  expect(store.getSnapshot().link).toBe("connected");
  at(7000);
  vi.advanceTimersByTime(1100);
  expect(store.getSnapshot().link).toBe("stale");
  say({ t: "beat" });
  expect(store.getSnapshot().link).toBe("connected");
  store.dispose();
  vi.useRealTimers();
});

test("commands are checked and numbered", () => {
  const { store, sent } = setup();
  store.send("pin", { item: "StartBow" });
  expect(JSON.parse(sent[0]!)).toEqual({ c: "pin", v: 1, id: 1, args: { item: "StartBow" } });
  expect(() => store.send("pin", {} as never)).toThrow();
  store.dispose();
});
