import { readPack } from "../logic/pack.ts";
import { buildFont } from "./font.ts";
import { readTexture, type Pixels } from "./phyre.ts";
import { SPRITES } from "./sprites.ts";
import { readTables, type Tables } from "./tables.ts";

/**
 * The game's pictures, font and texts, made from the cache files FFXDS.exe filled from the player's own install.
 * Nothing of it is in this package. Everything may be missing: every screen reads well without.
 */
type Pack = Map<string, () => Promise<Uint8Array>>;

export interface ArtState {
  /** Finished pictures: "face:0", "icon:29", "place:woods", "fiend:12" ... to an address for CSS. */
  pictures: ReadonlyMap<string, string>;
  tables?: Tables;
  /** Pictures that could not be made; "core" is the font, the texts and the small pictures. Tried again when more files are ready. */
  failed: readonly string[];
  loaded: boolean;
}

export const FONT = "Spira Menu";
const breathe = () => new Promise((r) => setTimeout(r));

export function createArt() {
  let state: ArtState = { pictures: new Map(), failed: [], loaded: false };
  let ready: readonly string[] = [];
  let address = (name: string) => name;
  const listeners = new Set<() => void>();
  const packs = new Map<string, Promise<Pack>>();
  const wanted = new Set<string>();
  const queued = new Set<string>();
  /* one thing at a time, so the page stays quick */
  let queue = Promise.resolve();

  const set = (next: Partial<ArtState>) => {
    state = { ...state, ...next };
    for (const fn of listeners) fn();
  };
  const show = (more: [string, string][]) => set({ pictures: new Map([...state.pictures, ...more]) });

  function pack(name: string): Promise<Pack> {
    let p = packs.get(name);
    if (!p) {
      p = fetch(address(name)).then(async (r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return readPack(await r.arrayBuffer());
      });
      p.catch(() => packs.delete(name));
      packs.set(name, p);
    }
    return p;
  }
  function later(name: string, work: () => Promise<void>) {
    if (queued.has(name)) return;
    queued.add(name);
    queue = queue
      .then(work)
      .catch((e: unknown) => {
        console.warn(`[art] ${name}: ${String(e)}`);
        set({ failed: [...state.failed, name] });
      })
      .finally(() => queued.delete(name));
  }
  const piece = async (name: string, key: string) => {
    const get = (await pack(name)).get(key);
    if (!get) throw new Error(`no ${key}`);
    return get();
  };

  async function core() {
    const load = (key: string) => piece("core", key);
    const [monsters, item, key, treasure, find] = await Promise.all([
      Promise.all(["monster1", "monster2", "monster3"].map(load)),
      load("item"),
      load("key"),
      load("treasure"),
      load("find"),
    ]);
    set({ tables: readTables({ monsters, item, key, treasure, find }) });
    const font = buildFont([readTexture(await load("font0")), readTexture(await load("font1"))], await load("widths"));
    document.fonts.add(await new FontFace(FONT, font).load());
    for (const [sheet, crops] of Object.entries(SPRITES)) {
      await breathe();
      const canvas = paint(readTexture(await load(sheet)));
      const made: [string, string][] = [];
      for (const [name, [x, y, w, h]] of Object.entries(crops)) made.push([name, await crop(canvas, x, y, w, h)]);
      show(made);
    }
    const water = paint(readTexture(await load("water"), true));
    show([["place:water", await crop(water, 0, 0, water.width, water.height, "image/jpeg")]]);
    set({ loaded: true });
  }

  function start(name: string) {
    const [kind, id] = name.split(":") as [string, string];
    const file = kind === "fiend" ? "fiends" : kind === "place" && id !== "water" ? id : undefined;
    if (!file || !ready.includes(file) || state.failed.includes(name) || state.pictures.has(name)) return;
    later(name, async () => {
      const canvas = paint(readTexture(await piece(file, id), kind === "place"));
      show([[name, await crop(canvas, 0, 0, canvas.width, canvas.height, kind === "place" ? "image/jpeg" : "image/png")]]);
      if (kind === "place") packs.delete(file); /* the finished picture is enough */
    });
  }

  return {
    get: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    /** The files that may be read now. */
    offer(files: readonly string[], addressOf: (name: string) => string) {
      [ready, address] = [files, addressOf];
      if (state.failed.length) set({ failed: [] });
      if (files.includes("core") && !state.loaded) later("core", core);
      wanted.forEach(start);
    },
    /** Asks for a picture that is made only when a screen needs it. */
    want(name: string) {
      if (wanted.has(name)) return;
      wanted.add(name);
      start(name);
    },
  };
}

function paint(p: Pixels): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [p.width, p.height];
  canvas.getContext("2d")!.putImageData(new ImageData(p.rgba, p.width, p.height), 0, 0);
  return canvas;
}

async function crop(from: HTMLCanvasElement, x: number, y: number, w: number, h: number, type = "image/png"): Promise<string> {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [w, h];
  canvas.getContext("2d")!.drawImage(from, x, y, w, h, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.88));
  if (!blob) throw new Error("no picture came out");
  return URL.createObjectURL(blob);
}
