import type { DroidDeckBridge } from "@mods/kit";
import { protocol } from "../protocol.ts";
import { ConsoleReader, type Reading } from "./console.ts";
import { cachesIn } from "./gamestate.ts";
import { Tail } from "./tail.ts";

/** The game keeps its log in hl2, although it runs from hl2_complete. Seen on the Thor. */
export const LOG = "hl2/console.log";
export const GAMESTATE = "hl2_complete/gamestate.txt";

type Topic = keyof typeof protocol.topics;

/** The loop counts frames: health and ammo come every 4 seconds at 60 fps, every 8 at 30. Later than this, the page dims them. */
const OLD_MS = 5000;

/** Turns readings into protocol lines: changed topics only, and a beat when nothing changed. */
export class Lines {
  private session = "";
  private seq = 0;
  private last = new Map<string, string>();
  /** The latest full pass: when it came, and whether it held a player. */
  private full: { at: number; player: boolean } | undefined;

  constructor(private readonly emit: (line: string) => void) {}

  begin(session: string) {
    this.session = session;
    this.seq = 0;
    this.last.clear();
    this.full = undefined;
    this.send("hello", { source: "console.log" });
  }

  /** True when it was new. */
  send(topic: Topic, data: object): boolean {
    const body = JSON.stringify(data);
    if (this.last.get(topic) === body) return false;
    this.last.set(topic, body);
    this.emit(JSON.stringify({ t: topic, v: protocol.version, session: this.session, seq: this.seq++, ...data }));
    return true;
  }

  beat() {
    this.emit(JSON.stringify({ t: "beat", v: protocol.version, session: this.session, seq: this.seq++ }));
  }

  reading(r: Reading, now = performance.now()) {
    const player = r.health !== undefined;
    if (!r.here) this.full = { at: now, player };
    let changed = this.full ? this.send("reading", { loop: true, player: this.full.player, old: now - this.full.at > OLD_MS || undefined }) : false;
    if (r.map) changed = this.send("place", { map: r.map, at: r.at }) || changed;
    if (player) {
      changed = this.send("vitals", { health: r.health, suit: r.suit }) || changed;
      changed = this.send("ammo", { clip: r.clip, type: r.type, altType: r.altType, reloading: r.reloading, stock: r.stock }) || changed;
    }
    if (!changed) this.beat();
  }
}

/**
 * How long to rest after a look at the log that took this long. A slow one means a long file read whole, so then look less often,
 * but the page calls the game quiet after 6 silent seconds: this rest and the next look together stay under 5.
 */
const rest = (took: number) => Math.max(700, Math.min(took * 10, 5000 - took));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Takes the place of DroidDeck's socket, which this companion does not have: same calls, same lines.
 * Call before mount(). Never throws; a file that cannot be read is tried again.
 */
export function startFeed(bridge: DroidDeckBridge) {
  const onMessage: ((line: string) => void)[] = [];
  const onStatus: Parameters<DroidDeckBridge["onStatus"]>[0][] = [];
  let connected = false;
  Object.assign(bridge, {
    onMessage: (fn: (typeof onMessage)[number]) => void onMessage.push(fn),
    onStatus: (fn: (typeof onStatus)[number]) => {
      onStatus.push(fn);
      fn(connected ? "connected" : "waiting");
    },
  });

  const lines = new Lines((line) => onMessage.forEach((fn) => fn(line)));
  let found: string[] | null = null;
  /** The newest of each kind of pass: a cheap one must not push out the health and ammo before it. */
  const newest: { full?: Reading; here?: Reading } = {};
  const take = (r: Reading) => {
    if (!r.here) newest.full = r;
    newest.here = r.here ? r : undefined;
  };
  let reader = new ConsoleReader(take);

  const begin = () => {
    connected = true;
    onStatus.forEach((fn) => fn("connected"));
    lines.begin(String(Date.now()));
  };

  const readLog = async () => {
    const tail = new Tail(bridge.gameFileUrl(LOG));
    for (;;) {
      const started = performance.now();
      try {
        const got = await tail.poll();
        if (got.kind === "missing" && connected) {
          connected = false;
          onStatus.forEach((fn) => fn("waiting"));
        }
        if (got.kind === "restarted" || (got.kind === "more" && !connected)) {
          reader = new ConsoleReader(take);
          begin();
        }
        if (got.kind === "restarted" || got.kind === "more") {
          newest.full = newest.here = undefined;
          reader.push(got.text);
          const passes = [newest.full, newest.here].filter((r) => r !== undefined);
          if (passes.length) {
            passes.forEach((r) => lines.reading(r));
            // Only next to a reading: on its own it would look like a sign of life from a game that went quiet.
            if (found) lines.send("found", { caches: found });
          } else if (!reader.loop) lines.send("reading", { loop: false, player: false });
        }
      } catch (error) {
        console.warn("[half-life-2] log", error);
      }
      await sleep(rest(performance.now() - started));
    }
  };

  const readCaches = async () => {
    for (;;) {
      try {
        const res = await fetch(bridge.gameFileUrl(GAMESTATE), { cache: "no-store" });
        const now = res.ok ? cachesIn(await res.text()) : null;
        if (now) found = now;
      } catch (error) {
        console.warn("[half-life-2] caches", error);
      }
      await sleep(15_000);
    }
  };

  void readLog();
  void readCaches();
}
