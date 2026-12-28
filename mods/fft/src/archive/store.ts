import { readIndex, headSize, HEAD, type Entry } from "./pack.ts";
import { readNames } from "./nex.ts";
import type { Source } from "./source.ts";
import { readFace, type Picture } from "./tex.ts";

/**
 * Names and portraits, read from the player's own archives while playing. Nothing of them is in this package,
 * nothing is written anywhere, and every screen reads well without.
 */
export interface Names {
  jobs?: Record<string, string>;
  abilities?: Record<string, string>;
  items?: Record<string, string>;
  people?: Record<string, string>;
}
type Step = "waiting" | "ok" | "failed";
export interface Archives {
  names: Names;
  /** Finished portraits: "052_08" to an address. */
  faces: ReadonlyMap<string, string>;
  steps: { names: Step; faces: Step };
  /** Why one of them failed, in plain words. */
  why?: string;
}

const TEXTS = "data/enhanced/0004.en.pac";
const PICTURES = "data/enhanced/0008.pac";
const TABLES = [
  ["jobs", "job"],
  ["abilities", "ability"],
  ["items", "item"],
  ["people", "charaname"],
] as const;
const FACE = /^ui\/ffto\/common\/face\/texture\/wldface_(\d{3}_\d{2})_uitx\.tex$/;
/** A portrait file is about 50 KB; far more is something else. */
const MAX_FACE = 512 * 1024;
/** Lets the page draw and answer taps between two pieces of work. */
const breathe = () => new Promise((r) => setTimeout(r));

interface Tools {
  open: (path: string) => Promise<Source>;
  /** Makes an address of finished points. */
  paint: (p: Picture) => Promise<string>;
}

async function index(source: Source, pick: (path: string) => boolean) {
  const [first] = await source.read([{ at: 0, length: HEAD }]);
  const [head] = await source.read([{ at: 0, length: headSize(first!) }]);
  return readIndex(head!, pick);
}

export function createArchives(tools: Tools) {
  let state: Archives = { names: {}, faces: new Map(), steps: { names: "waiting", faces: "waiting" } };
  const listeners = new Set<() => void>();
  const wanted = new Set<string>();
  const packed = new Map<string, Uint8Array>();
  let started = false;
  let pictures: { source: Source; files: Map<string, Entry> } | undefined;
  /* one thing at a time, so the page stays quick and the game's own reading is not disturbed much */
  let queue = Promise.resolve();

  const set = (next: Partial<Archives>) => {
    state = { ...state, ...next };
    for (const fn of listeners) fn();
  };
  const later = (step: keyof Archives["steps"], what: string, work: () => Promise<void>) => {
    queue = queue.then(work).catch((e: unknown) => {
      const why = `${what} could not be read: ${e instanceof Error ? e.message : String(e)}`;
      console.warn(`[archives] ${why}`);
      set({ why, ...(step === "names" || !state.faces.size ? { steps: { ...state.steps, [step]: "failed" } } : {}) });
    });
  };

  async function names() {
    const files = await tools.open(TEXTS).then(async (source) => {
      const found = await index(source, (p) => TABLES.some(([, table]) => p === `nxd/${table}.nxd`));
      const entries = [...found.values()];
      const parts = new Map(entries.map((e) => [`${e.at}:${e.length}`, e]));
      const raw = await source.read([...parts.values()]);
      const bytes = new Map([...parts.keys()].map((key, i) => [key, raw[i]!]));
      return new Map([...found].map(([path, e]) => [path, () => e.open(bytes.get(`${e.at}:${e.length}`)!)]));
    });
    for (const [key, table] of TABLES) {
      await breathe();
      const file = files.get(`nxd/${table}.nxd`);
      if (!file) throw new Error(`it has no ${table} table`);
      set({ names: { ...state.names, [key]: readNames(table, file()) } });
    }
    set({ steps: { ...state.steps, names: "ok" } });
  }

  async function faceIndex() {
    const source = await tools.open(PICTURES);
    const found = await index(source, (p) => FACE.test(p));
    pictures = { source, files: new Map([...found].filter(([, e]) => e.length <= MAX_FACE).map(([p, e]) => [FACE.exec(p)![1]!, e])) };
    if (!pictures.files.size) throw new Error("it has no portraits");
  }

  async function draw(face: string) {
    const entry = pictures?.files.get(face);
    if (!entry || !pictures || state.faces.has(face)) return;
    let raw = packed.get(face);
    if (!raw) {
      if (pictures.source.cuts) [raw] = await pictures.source.read([entry]);
      else {
        /* the whole file has to go by: take all portraits (10 MB) in that one go */
        const all = [...pictures.files];
        const parts = await pictures.source.read(all.map(([, e]) => e));
        all.forEach(([name], i) => packed.set(name, parts[i]!));
        raw = packed.get(face);
      }
    }
    await breathe();
    const address = await tools.paint(readFace(entry.open(raw!)));
    packed.delete(face);
    set({ faces: new Map(state.faces).set(face, address), steps: { ...state.steps, faces: "ok" } });
  }
  const drawLater = (face: string) => later("faces", "Portraits", () => draw(face));

  return {
    get: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    /** Call once the game is far enough that its files may be read too. */
    start() {
      if (started) return;
      started = true;
      later("names", "Names", names);
      later("faces", "Portraits", faceIndex);
      wanted.forEach(drawLater);
    },
    /** Asks for a portrait; it is made only once. */
    want(face: string) {
      if (wanted.has(face)) return;
      wanted.add(face);
      if (started) drawLater(face);
    },
    /** For tests: when everything asked for so far is done. */
    settled: () => queue,
  };
}
