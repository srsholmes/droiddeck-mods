import * as v from "valibot";
import type { BridgeStatus, DroidDeckBridge } from "./bridge.ts";
import { parseLine, type CommandArgs, type CommandName, type Protocol, type TopicData, type TopicName } from "./protocol.ts";

/** "stale": connected, but nothing (not even a heartbeat) arrived for staleMs. */
export type LinkState = "waiting" | "port_busy" | "connected" | "stale";

export interface Snapshot<P extends Protocol> {
  link: LinkState;
  session: string | null;
  topics: { [K in TopicName<P>]?: TopicData<P, K> };
  /** The newest message that did not match the protocol, in words. Gone once its topic is readable again, or the game restarts. */
  lastError?: string;
}

export interface CompanionStore<P extends Protocol = Protocol> {
  getSnapshot(): Snapshot<P>;
  subscribe(fn: () => void): () => void;
  send<K extends CommandName<P>>(name: K, args: CommandArgs<P, K>): boolean;
  /** Messages that did not match the protocol, newest last (at most 50). */
  errors: string[];
  bridge: DroidDeckBridge;
  dispose(): void;
}

export function createStore<P extends Protocol>(protocol: P, bridge: DroidDeckBridge, opts: { staleMs?: number; now?: () => number } = {}): CompanionStore<P> {
  const staleMs = opts.staleMs ?? 6000;
  const now = opts.now ?? Date.now;
  const listeners = new Set<() => void>();
  const errors: string[] = [];
  let status: BridgeStatus = "waiting";
  let lastAt = now();
  let commandId = 0;
  let badTopic: string | undefined;
  let snap: Snapshot<P> = { link: "waiting", session: null, topics: {} };

  const set = (next: Partial<Snapshot<P>>) => {
    snap = { ...snap, ...next };
    for (const fn of listeners) fn();
  };
  const refreshLink = () => {
    const link: LinkState = status !== "connected" ? status : now() - lastAt > staleMs ? "stale" : "connected";
    if (link !== snap.link) set({ link });
  };

  bridge.onStatus((s) => {
    status = s;
    lastAt = now();
    refreshLink();
  });
  bridge.onMessage((line) => {
    const msg = parseLine(protocol, line);
    if (!msg.ok) {
      errors.push(msg.error);
      if (errors.length > 50) errors.shift();
      console.error(`[companion] ${msg.error}`);
      badTopic = msg.topic;
      set({ lastError: msg.error });
      return;
    }
    lastAt = now();
    const fresh = msg.env.session !== snap.session;
    const restarted = fresh && snap.session !== null;
    if (snap.lastError !== undefined && (restarted || badTopic === undefined || badTopic === msg.env.t)) set({ lastError: undefined });
    if (fresh || msg.env.t !== "beat") {
      const topics = fresh ? {} : snap.topics;
      set({ session: msg.env.session, topics: msg.env.t === "beat" ? topics : { ...topics, [msg.env.t]: msg.data } });
    }
    refreshLink();
  });
  const timer = setInterval(refreshLink, 1000);

  return {
    getSnapshot: () => snap,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    send(name, args) {
      const schema = protocol.commands[name];
      if (!schema) throw new Error(`unknown command "${name}"`);
      return bridge.send(JSON.stringify({ c: name, v: protocol.version, id: ++commandId, args: v.parse(schema, args) }));
    },
    errors,
    bridge,
    dispose: () => clearInterval(timer),
  };
}
