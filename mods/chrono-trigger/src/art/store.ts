import { frontFrame, readFrames, TILE } from "./cel.ts";
import { readPack, type Pack } from "./pack.ts";
import { readTables, type TableFile, type Tables } from "./tables.ts";

/**
 * The game's pictures, texts and tables, from the cache files CTDS.exe filled out of the player's own install. Nothing of
 * them is in this package. Everything may be missing: every screen reads well without.
 */
export interface Picture {
  src: string;
  width: number;
  height: number;
  image: HTMLImageElement;
}
export interface ArtState {
  /** "face:0", "element:3", "figure:2", "painting:night", "monster:126", "dial", "window" ... */
  pictures: ReadonlyMap<string, Picture>;
  tables?: Tables;
  /** Files that could not be used. */
  failed: readonly string[];
  loaded: boolean;
}

const TABLES: TableFile[] = [
  "monster",
  "item",
  "tech",
  "map",
  "gain",
  "rooms",
  "chestat",
  "chests",
  "techbase",
  "techwho",
  "techneed",
  "techmp",
  "techhit",
  "techaim",
];
const MONSTERS_A_FILE = 64; // SHARE in game-src/arc.c
const breathe = () => new Promise((r) => setTimeout(r));

export function createArt() {
  let state: ArtState = { pictures: new Map(), failed: [], loaded: false };
  let ready: readonly string[] = [];
  let address = (name: string) => name;
  const listeners = new Set<() => void>();
  const packs = new Map<string, Promise<Pack>>();
  const wanted = new Set<string>();
  const asked = new Set<string>();
  /* one thing at a time, so the page stays quick */
  let queue = Promise.resolve();

  const set = (next: Partial<ArtState>) => {
    state = { ...state, ...next };
    for (const fn of listeners) fn();
  };
  const show = (name: string, picture: Picture) => set({ pictures: new Map(state.pictures).set(name, picture) });

  function pack(name: string): Promise<Pack> {
    let p = packs.get(name);
    if (!p) {
      p = fetch(address(name)).then(async (r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return readPack(await r.arrayBuffer());
      });
      packs.set(name, p);
      p.catch(() => packs.get(name) === p && packs.delete(name)); // the next one who asks tries again
      /* big ones are let go again; the finished pictures stay */
      const big = [...packs.keys()].filter((k) => k !== "core");
      if (big.length > 2) packs.delete(big[0]!);
    }
    return p;
  }
  function later(what: string, work: () => Promise<void>) {
    queue = queue.then(work).catch((e: unknown) => {
      console.warn(`[art] ${what}: ${String(e)}`);
      set({ failed: [...state.failed, what] });
    });
  }
  const piece = async (file: string, key: string) => {
    const get = (await pack(file)).get(key);
    if (!get) throw new Error(`no ${key}`);
    return get();
  };
  const picture = async (file: string, key: string) => createImageBitmap(new Blob([(await piece(file, key)) as Uint8Array<ArrayBuffer>]));

  async function core() {
    const files = {} as Record<TableFile, Uint8Array>;
    for (const key of TABLES) files[key] = await piece("core", key);
    set({ tables: readTables(files) });
    await breathe();
    const windows = await picture("core", "window");
    show("window", await crop(windows, 200, 136, 297, 166));
    show("chosen", await crop(windows, 200, 440, 276, 70));
    const faces = await picture("core", "face");
    for (let i = 0; i < 7; i++) show(`face:${i}`, await crop(faces, (i & 3) * 96, (i >> 2) * 88, 96, 88));
    const icons = await picture("core", "element");
    for (const [i, x] of [96, 64, 32, 0].entries()) show(`element:${i}`, await crop(icons, x, 32, 32, 32));
    await breathe();
    show("dial", await dial(await picture("core", "clock")));
    const pendulum = await picture("core", "pendulum");
    show("pendulum", await crop(pendulum, 0, 0, pendulum.width, pendulum.height));
    set({ loaded: true });
  }

  const MAKE: Record<string, { file: (id: string) => string; make: (id: string) => Promise<Picture> }> = {
    figure: { file: () => "figures", make: async (id) => trim(await picture("figures", id)) },
    painting: { file: () => "paintings", make: async (id) => crop(await picture("paintings", id), 104, 45, 750, 550, "image/jpeg") },
    monster: {
      file: (id) => `monsters${Math.floor(Number(id) / MONSTERS_A_FILE)}`,
      async make(id) {
        const file = `monsters${Math.floor(Number(id) / MONSTERS_A_FILE)}`;
        return monster(Number(id), await picture(file, `p${id}`), await piece(file, `c${id}`));
      },
    },
  };
  function start(name: string) {
    const [kind, id] = name.split(":") as [string, string];
    const how = MAKE[kind];
    if (!how || asked.has(name) || !ready.includes(how.file(id))) return;
    asked.add(name);
    later(name, async () => show(name, await how.make(id)));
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
      /* what failed gets another go whenever the helper has news */
      state.failed.forEach((what) => asked.delete(what));
      if (state.failed.length) set({ failed: [] });
      if (files.includes("core") && !asked.has("core")) {
        asked.add("core");
        later("core", core);
      }
      wanted.forEach(start);
    },
    /** Asks for a picture that is made only when a screen needs it. */
    want(name: string) {
      wanted.add(name);
      start(name);
    },
  };
}

function sheet(width: number, height: number) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.imageSmoothingEnabled = false;
  return { canvas, pen };
}
async function finish(canvas: HTMLCanvasElement, type = "image/png"): Promise<Picture> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.9));
  if (!blob) throw new Error("no picture came out");
  /* decoded before it is shown and held, or the plain look would vanish for a moment before the picture comes */
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  await image.decode();
  return { src: image.src, width: canvas.width, height: canvas.height, image };
}
async function crop(from: ImageBitmap, x: number, y: number, w: number, h: number, type?: string) {
  const { canvas, pen } = sheet(w, h);
  pen.drawImage(from, x, y, w, h, 0, 0, w, h);
  return finish(canvas, type);
}

/** The painted hero without the empty paper around, on white: it is multiplied onto a colour. */
async function trim(from: ImageBitmap) {
  const { canvas, pen } = sheet(from.width, from.height);
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, from.width, from.height);
  pen.drawImage(from, 0, 0);
  const { data } = pen.getImageData(0, 0, from.width, from.height);
  let [x0, y0, x1, y1] = [from.width, from.height, 0, 0];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i]! > 238 && data[i + 1]! > 238 && data[i + 2]! > 238) continue;
    const [x, y] = [(i >> 2) % from.width, Math.floor((i >> 2) / from.width)];
    [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
  }
  if (x1 <= x0) throw new Error("an empty picture");
  const out = sheet(x1 - x0 + 1, y1 - y0 + 1);
  out.pen.drawImage(canvas, -x0, -y0);
  return finish(out.canvas, "image/jpeg");
}

/** The clock face behind the game's menus, which is nearly black there: brought into the light, in the colour of old brass. */
async function dial(from: ImageBitmap) {
  const [w, h] = [470, 500];
  const { canvas, pen } = sheet(w, h);
  pen.drawImage(from, 960, 0, w, h, 0, 0, w, h);
  const image = pen.getImageData(0, 0, w, h);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const x = (i >> 2) % w;
    const paper = 12 + (Math.min(x, 300) / 300) * 22; // the menu gets lighter to the right
    const light = Math.max(0, Math.min(1, ((d[i]! + d[i + 1]! + d[i + 2]!) / 3 - paper) / 16));
    [d[i], d[i + 1], d[i + 2], d[i + 3]] = [236, 214, 160, light * 255];
  }
  pen.putImageData(image, 0, 0);
  return finish(canvas);
}

/** Puts the frame that faces you together from its tiles. The sheets hold every pixel twice; one is kept. */
async function monster(id: number, from: ImageBitmap, cel: Uint8Array) {
  const parts = frontFrame(id, readFrames(cel));
  if (!parts) throw new Error("no frame");
  const x0 = Math.min(...parts.map((p) => p.x));
  const y0 = Math.min(...parts.map((p) => p.y));
  const w = Math.max(...parts.map((p) => p.x)) + TILE - x0;
  const h = Math.max(...parts.map((p) => p.y)) + TILE - y0;
  const { canvas, pen } = sheet(w / 2, h / 2);
  for (const p of [...parts].reverse()) {
    pen.setTransform(p.flipX ? -0.5 : 0.5, 0, 0, p.flipY ? -0.5 : 0.5, (p.x - x0 + (p.flipX ? TILE : 0)) / 2, (p.y - y0 + (p.flipY ? TILE : 0)) / 2);
    pen.drawImage(from, p.sx, p.sy, TILE, TILE, 0, 0, TILE, TILE);
  }
  /* without the empty rows around it, so it stands on the ground */
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
  let [l, t, r, b] = [canvas.width, canvas.height, 0, 0];
  for (let i = 3; i < data.length; i += 4) {
    if (!data[i]) continue;
    const [x, y] = [(i >> 2) % canvas.width, Math.floor((i >> 2) / canvas.width)];
    [l, r, t, b] = [Math.min(l, x), Math.max(r, x), Math.min(t, y), Math.max(b, y)];
  }
  if (r < l) throw new Error("an empty picture");
  const out = sheet(r - l + 1, b - t + 1);
  out.pen.drawImage(canvas, -l, -t);
  return finish(out.canvas);
}
