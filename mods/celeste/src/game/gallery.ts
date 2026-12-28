import { readMeta, unpack, type Entry } from "./atlas.ts";
import { readMap, type GameMap } from "./map-file.ts";
import { readTiles, type Tiles } from "./tiles.ts";

/** One of the game's pictures. The canvas holds only the painted part; left and top say where it sits in the full picture. */
export interface Picture {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
  w: number;
  h: number;
}
/** All it takes to draw one chapter the way the game does. */
export interface ChapterArt {
  name: string;
  map: GameMap;
  front: Tiles;
  back: Tiles;
}

const ATLASES = "Content/Graphics/Atlases/";
const LONGEST_TURN_MS = 10;
const TRIES = 3;

/** Gives the screen a turn whenever we worked for a while. */
function resting() {
  let since = performance.now();
  return () => {
    if (performance.now() - since < LONGEST_TURN_MS) return undefined;
    return new Promise<void>((go) =>
      setTimeout(() => {
        since = performance.now();
        go();
      }),
    );
  };
}

/**
 * The game's own pictures, read from the player's install and never copied. Two sheets matter: Gui (emblems, berries, paper)
 * and Gameplay (tiles, decals, skies). Each visit to a sheet takes out all that is wanted at once, as it must be read from its start.
 */
export class Gallery {
  private readonly shelf = new Map<string, Picture>();
  private readonly metas = new Map<string, Promise<Map<string, Entry>>>();
  private readonly listeners = new Set<() => void>();
  private queue: Promise<void> = Promise.resolve();
  private readonly urls = new Map<string, string>();
  chapter: ChapterArt | undefined;
  private chapterAsked = "";
  open = false;
  /** What could not be read, by job. A later success takes it back. */
  private readonly problems = new Map<string, string>();
  /** Grows with every arrival. */
  version = 0;

  constructor(private readonly retryMs = 2000) {}

  get problem(): string {
    return [...this.problems.values()][0] ?? "";
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  get = (name: string) => this.shelf.get(name.toLowerCase());
  has = (name: string) => this.shelf.has(name.toLowerCase());

  /** As an address for CSS and <img>. */
  url(name: string): string | undefined {
    const key = name.toLowerCase();
    const known = this.urls.get(key);
    if (known) return known;
    const picture = this.shelf.get(key);
    if (!picture) return undefined;
    const full = document.createElement("canvas");
    full.width = picture.w;
    full.height = picture.h;
    full.getContext("2d")!.drawImage(picture.canvas, picture.left, picture.top);
    const url = full.toDataURL();
    this.urls.set(key, url);
    return url;
  }

  private arrived() {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  private names(atlas: string) {
    let meta = this.metas.get(atlas);
    if (!meta) {
      meta = window.droiddeck.readGameFile(`${ATLASES}${atlas}.meta`).then(readMeta);
      this.metas.set(atlas, meta);
      meta.catch(() => this.metas.delete(atlas)); // read again at the next try
    }
    return meta;
  }

  /** One job after the other: two sheets at once would take too much memory. A read can fail while the game starts, so each job gets a few tries. */
  private later(name: string, work: () => Promise<void>) {
    this.queue = this.queue.then(async () => {
      for (let n = 1; n <= TRIES; n++) {
        try {
          await work();
          if (this.problems.delete(name)) this.arrived();
          return;
        } catch (e) {
          this.problems.set(name, String(e));
          console.warn(`[gallery] ${name}: ${String(e)}`);
          this.arrived();
          if (n < TRIES) await new Promise((go) => setTimeout(go, this.retryMs));
        }
      }
    });
    return this.queue;
  }

  /** Every picture whose name is given, or starts with a given name ending in "*". */
  want(atlas: string, wanted: readonly string[]) {
    if (!this.open) return;
    void this.later(atlas, () => this.fetch(atlas, wanted));
  }

  private async fetch(atlas: string, wanted: readonly string[]) {
    const names = await this.names(atlas);
    const starts = wanted.filter((w) => w.endsWith("*")).map((w) => w.slice(0, -1).toLowerCase());
    const list = [
      ...new Set([
        ...wanted.filter((w) => !w.endsWith("*")).map((w) => w.toLowerCase()),
        ...(starts.length ? [...names.keys()].filter((n) => starts.some((s) => n.startsWith(s))) : []),
      ]),
    ].filter((n) => names.has(n) && !this.shelf.has(n));
    if (!list.length) return;
    for (const sheet of new Set(list.map((n) => names.get(n)!.sheet))) {
      const mine = list.filter((n) => names.get(n)!.sheet === sheet);
      const entries = mine.map((n) => names.get(n)!);
      const pixels = await unpack(await window.droiddeck.readGameFile(`${ATLASES}${sheet}.data`), entries, resting());
      pixels.forEach((p, i) => {
        const e = entries[i]!;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, p.w);
        canvas.height = Math.max(1, p.h);
        if (p.w && p.h) canvas.getContext("2d")!.putImageData(new ImageData(p.rgba, p.w, p.h), 0, 0);
        this.shelf.set(mine[i]!, { canvas, left: e.left, top: e.top, w: e.fullW, h: e.fullH });
      });
    }
    this.arrived();
  }

  /** The map file, the tile rules and all pictures a chapter is drawn with. */
  enter(name: string, spikes: string) {
    if (!this.open || this.chapterAsked === name) return;
    this.chapterAsked = name;
    void this.later("chapter", async () => {
      if (this.chapterAsked !== name) return;
      const text = async (file: string) => new TextDecoder().decode(await window.droiddeck.readGameFile(`Content/Graphics/${file}.xml`));
      const [file, front, back] = await Promise.all([
        window.droiddeck.readGameFile(`Content/Maps/${name}.bin`),
        text("ForegroundTiles"),
        text("BackgroundTiles"),
      ]);
      const map = readMap(file);
      const art: ChapterArt = { name, map, front: readTiles(front), back: readTiles(back) };
      await this.fetch("Gameplay", chapterPictures(art, spikes));
      this.chapter = art;
      this.arrived();
    });
  }
}

/** Things worth seeing on a map, with the picture that stands for them. Berries, cassettes and hearts are secrets: never here. */
export const LANDMARKS: Record<string, string> = {
  refill: "objects/refill/idle00",
  spring: "objects/spring/00",
  booster: "objects/booster/booster00",
  infiniteStar: "objects/flyfeather/idle00",
  cloud: "objects/clouds/cloud00",
};

export function chapterPictures(art: Pick<ChapterArt, "map" | "front" | "back">, spikes: string): string[] {
  const want = new Set<string>(["tilesets/scenery", "objects/jumpthru/*", ...Object.values(LANDMARKS), `danger/spikes/${spikes}_*`]);
  const letters = new Set<string>();
  for (const room of art.map.rooms.values()) {
    for (const row of [...room.solids, ...room.back]) for (const c of row) letters.add(c);
    for (const t of room.things) {
      if (typeof t.has["tiletype"] === "string") letters.add(t.has["tiletype"]);
      if (t.name.startsWith("spikes") && typeof t.has["type"] === "string" && t.has["type"] !== "default") want.add(`danger/spikes/${t.has["type"]}_*`);
    }
    for (const d of [...room.frontDecals, ...room.backDecals]) want.add(d.picture);
  }
  letters.add("3"); // what a hidden wall is made of when it does not say
  for (const c of letters) for (const kind of [art.front.get(c), art.back.get(c)]) if (kind) want.add(kind.sheet);
  for (const layer of art.map.sky) want.add(layer.picture);
  return [...want];
}
