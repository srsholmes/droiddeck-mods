import { createShelf } from "@mods/art";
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

export const FONT = "Spira Menu";
const breathe = () => new Promise((r) => setTimeout(r));

export function createArt() {
  let tables: Tables | undefined;
  let loaded = false;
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
      p.catch(() => packs.delete(name));
      packs.set(name, p);
    }
    return p;
  }
  const piece = async (name: string, key: string) => {
    const get = (await pack(name)).get(key);
    if (!get) throw new Error(`no ${key}`);
    return get();
  };

  /** The font, the texts and the small pictures every screen uses. */
  async function core() {
    const load = (key: string) => piece("core", key);
    const [monsters, item, key, treasure, find] = await Promise.all([
      Promise.all(["monster1", "monster2", "monster3"].map(load)),
      load("item"),
      load("key"),
      load("treasure"),
      load("find"),
    ]);
    tables = readTables({ monsters, item, key, treasure, find });
    const font = buildFont([readTexture(await load("font0")), readTexture(await load("font1"))], await load("widths"));
    document.fonts.add(await new FontFace(FONT, font).load());
    for (const [sheet, crops] of Object.entries(SPRITES)) {
      await breathe();
      const canvas = paint(readTexture(await load(sheet)));
      const made: [string, string][] = [];
      for (const [name, [x, y, w, h]] of Object.entries(crops)) made.push([name, await crop(canvas, x, y, w, h)]);
      for (const [name, picture] of made) shelf.put(name, picture);
    }
    const water = paint(readTexture(await load("water"), true));
    shelf.put("place:water", await crop(water, 0, 0, water.width, water.height, "image/jpeg"));
    loaded = true;
  }

  /** The cache file a picture is made from; undefined for those that come with core. */
  const fileOf = (name: string) => {
    const [kind, id] = name.split(":");
    return name === "core" ? name : kind === "fiend" ? "fiends" : kind === "place" && id !== "water" ? id : undefined;
  };
  /** Addresses for CSS: "face:0", "icon:29", "place:woods", "fiend:12" ..., and "core" for the first load, which is no picture. */
  const shelf = createShelf<string>({
    ready(name) {
      const file = fileOf(name);
      return file !== undefined && ready.includes(file);
    },
    async make(name) {
      if (name === "core") return void (await core());
      const [kind, id] = name.split(":") as [string, string];
      const file = fileOf(name)!;
      const canvas = paint(readTexture(await piece(file, id), kind === "place"));
      const picture = await crop(canvas, 0, 0, canvas.width, canvas.height, kind === "place" ? "image/jpeg" : "image/png");
      if (kind === "place") packs.delete(file); /* the finished picture is enough */
      return picture;
    },
  });

  return {
    shelf,
    tables: () => tables,
    /** Everything of the first load is there. */
    loaded: () => loaded,
    /** The files that may be read now. What failed is tried again. */
    offer(files: readonly string[], addressOf: (name: string) => string) {
      [ready, address] = [files, addressOf];
      shelf.want("core");
      shelf.again();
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
