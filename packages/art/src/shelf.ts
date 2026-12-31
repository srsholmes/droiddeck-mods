export interface Shelf<T> {
  /** The finished piece. The same object every time, so it can be a snapshot for React. */
  get(name: string): T | undefined;
  /** Asks for a piece. It is made once, when its turn comes. */
  want(name: string): void;
  /** Puts a piece there that was made along with another one. */
  put(name: string, piece: T): void;
  /** Its turn has not come yet, or it is being made. */
  busy(name: string): boolean;
  /** Its making threw. A piece the game does not have is not a failure. */
  failed(name: string): boolean;
  /** What went wrong with it, for the Setup screen. */
  why(name: string): string | undefined;
  /** The names of all that failed; the same array until that changes. */
  failures(): readonly string[];
  /** Starts what was not `ready` before, and tries failed pieces again. Call it when new files are there and in a new session. */
  again(): void;
  subscribe(fn: () => void): () => void;
}

/**
 * Pieces of the game's art, made one after the other from the player's own files, so that the page stays quick and the
 * game's own reading is not disturbed. Everything may be missing: every screen must read well without.
 *
 * `make` gives undefined when the game has no such piece. `ready` says whether its file may be read by now.
 */
export function createShelf<T>({
  make,
  ready = () => true,
  atOnce = 1,
}: {
  make: (name: string) => Promise<T | undefined>;
  ready?: (name: string) => boolean;
  atOnce?: number;
}): Shelf<T> {
  const pieces = new Map<string, T>();
  /** What became of each name asked for. */
  const states = new Map<string, "waiting" | "queued" | "done" | "failed">();
  const queue: string[] = [];
  const listeners = new Set<() => void>();
  let failures: readonly string[] = [];
  const reasons = new Map<string, string>();
  let working = 0;

  const tell = () => {
    for (const fn of listeners) fn();
  };
  const settle = (name: string, reason?: string) => {
    states.set(name, reason === undefined ? "done" : "failed");
    if (reasons.has(name) === (reason === undefined)) failures = reason === undefined ? failures.filter((n) => n !== name) : [...failures, name];
    if (reason === undefined) reasons.delete(name);
    else reasons.set(name, reason);
  };
  const line = (name: string) => {
    states.set(name, "queued");
    queue.push(name);
  };
  async function work() {
    working++;
    for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
      await new Promise((r) => setTimeout(r)); // lets the page draw and answer taps between two pieces
      if (pieces.has(name)) {
        settle(name); // put there in the meantime
        continue;
      }
      try {
        const piece = await make(name);
        if (piece !== undefined) pieces.set(name, piece);
        settle(name);
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e);
        console.warn(`[art] ${name}: ${reason}`);
        settle(name, reason);
      }
      tell();
    }
    working--;
  }
  const start = () => {
    while (working < Math.min(atOnce, working + queue.length)) void work();
  };

  return {
    get: (name) => pieces.get(name),
    want(name) {
      if (states.has(name)) return;
      if (pieces.has(name)) return void states.set(name, "done");
      if (!ready(name)) return void states.set(name, "waiting");
      line(name);
      start();
    },
    put(name, piece) {
      pieces.set(name, piece);
      if (states.has(name) && states.get(name) !== "queued") settle(name);
      tell();
    },
    busy: (name) => states.get(name) === "queued",
    failed: (name) => reasons.has(name),
    why: (name) => reasons.get(name),
    failures: () => failures,
    again() {
      for (const [name, state] of states) if ((state === "waiting" || state === "failed") && ready(name)) line(name);
      start();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
}
