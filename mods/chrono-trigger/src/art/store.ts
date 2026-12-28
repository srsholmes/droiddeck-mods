import { createShelf } from "@mods/art";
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
  let tables: Tables | undefined;
  let ready: readonly string[] = [];
  let address = (name: string) => name;
  const packs = new Map<string, Promise<Pack>>();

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
  const piece = async (file: string, key: string) => {
    const get = (await pack(file)).get(key);
    if (!get) throw new Error(`no ${key}`);
    return get();
  };
  const bitmap = async (file: string, key: string) => createImageBitmap(new Blob([(await piece(file, key)) as Uint8Array<ArrayBuffer>]));

  /** The tables, and the small pictures every screen uses. */
  async function core() {
    const files = {} as Record<TableFile, Uint8Array>;
    for (const key of TABLES) files[key] = await piece("core", key);
    tables = readTables(files);
    await breathe();
    const windows = await bitmap("core", "window");
    shelf.put("window", await crop(windows, 200, 136, 297, 166));
    shelf.put("chosen", await crop(windows, 200, 440, 276, 70));
    const faces = await bitmap("core", "face");
    for (let i = 0; i < 7; i++) shelf.put(`face:${i}`, await crop(faces, (i & 3) * 96, (i >> 2) * 88, 96, 88));
    const icons = await bitmap("core", "element");
    for (const [i, x] of [96, 64, 32, 0].entries()) shelf.put(`element:${i}`, await crop(icons, x, 32, 32, 32));
    await breathe();
    shelf.put("dial", await dial(await bitmap("core", "clock")));
    const pendulum = await bitmap("core", "pendulum");
    shelf.put("pendulum", await crop(pendulum, 0, 0, pendulum.width, pendulum.height));
    loaded = true;
  }
  let loaded = false;

  /** Pictures that are made only when a screen needs them, by kind; the others come with core. */
  const MAKE: Record<string, { file: (id: string) => string; make: (id: string) => Promise<Picture | undefined> }> = {
    core: { file: () => "core", make: async () => void (await core()) },
    figure: { file: () => "figures", make: async (id) => trim(await bitmap("figures", id)) },
    painting: { file: () => "paintings", make: async (id) => crop(await bitmap("paintings", id), 104, 45, 750, 550, "image/jpeg") },
    monster: {
      file: (id) => `monsters${Math.floor(Number(id) / MONSTERS_A_FILE)}`,
      async make(id) {
        const file = `monsters${Math.floor(Number(id) / MONSTERS_A_FILE)}`;
        if (!(await pack(file)).has(`p${id}`)) return undefined; // the game has none for a few of them
        return monster(Number(id), await bitmap(file, `p${id}`), await piece(file, `c${id}`));
      },
    },
  };
  const how = (name: string) => {
    const [kind, id = ""] = name.split(":") as [string, string?];
    return { kind: MAKE[kind], id };
  };
  /** "face:0", "element:3", "figure:2", "painting:night", "monster:126", "dial", "window" ..., and "core" for the first load. */
  const shelf = createShelf<Picture>({
    ready(name) {
      const { kind, id } = how(name);
      return kind !== undefined && ready.includes(kind.file(id));
    },
    async make(name) {
      const { kind, id } = how(name);
      return kind?.make(id);
    },
  });

  return {
    shelf,
    tables: () => tables,
    /** Everything of the first load is there. */
    loaded: () => loaded,
    /** The files that may be read now. What failed gets another go whenever the helper has news. */
    offer(files: readonly string[], addressOf: (name: string) => string) {
      [ready, address] = [files, addressOf];
      shelf.want("core");
      shelf.again();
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
