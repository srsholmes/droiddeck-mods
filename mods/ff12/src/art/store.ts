import { createShelf, readBlocks } from "@mods/art";
import { readLibrary, type Library } from "./library.ts";
import { inkedAll, type Region } from "./region-ink.ts";
import { readRegion, readSymbols } from "./region.ts";

/**
 * What the page reads from the cache files FF12DS.exe fills from the player's own install. Nothing of it is in this
 * package, and everything may be missing: every screen reads well without.
 */
type Pack = Awaited<ReturnType<typeof readBlocks>>;
/** A region is several MB of ink; going back and forth between two should not read them anew. */
const KEPT = 2;

export function createArt(paint: (pixels: ReturnType<typeof readSymbols>[number]) => Promise<string>) {
  let library: Library | undefined;
  let ready: readonly string[] = [];
  let address = (name: string) => name;

  async function open(name: string): Promise<Pack> {
    const r = await fetch(address(name));
    if (!r.ok) throw new Error(`${name}.bin: ${r.status}`);
    return readBlocks(await r.arrayBuffer());
  }
  const from = (pack: Pack) => (key: string) => {
    const get = pack.get(key);
    if (!get) return Promise.reject(new Error("the game's archive does not have it"));
    return get();
  };

  /** "core", which fills the library and the symbols, and "symbol:5". */
  const shelf = createShelf<string>({
    ready: (name) => name === "core" && ready.includes("core"),
    async make() {
      const load = from(await open("core"));
      const read = await readLibrary(load);
      const problems = [...read.problems];
      try {
        const pictures = await Promise.all(readSymbols(await load("symbols")).map(paint));
        pictures.forEach((url, type) => shelf.put(`symbol:${type}`, url));
      } catch (e) {
        problems.push({
          what: "Map symbols",
          why: e instanceof Error ? e.message : String(e),
        });
      }
      library = { ...read, problems };
      return undefined;
    },
  });

  const regions = new Map<string, Region | "failed" | "waiting">();
  const listeners = new Set<() => void>();
  /** Map files that could not be read, and why. */
  let failures: readonly { what: string; why: string }[] = [];
  const forget = (name: string) => {
    if (failures.some((f) => f.what === name)) failures = failures.filter((f) => f.what !== name);
  };
  async function read(name: string) {
    regions.set(name, "waiting");
    forget(name);
    let region: Region | "failed" = "failed";
    try {
      region = inkedAll(readRegion(await from(await open(name))("map")));
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      console.warn(`[art] ${name}: ${why}`);
      failures = [...failures, { what: name, why }];
    }
    if (!regions.has(name)) return; // left behind in the meantime
    regions.set(name, region);
    for (const fn of listeners) fn();
  }

  return {
    shelf,
    library: () => library,
    regions: {
      get: (name: string | undefined) => (name === undefined ? undefined : regions.get(name)),
      failures: () => failures,
      /** Reads it unless it is there or on its way. What failed is tried again. */
      want(name: string) {
        const has = regions.get(name);
        if (has !== undefined && has !== "failed") {
          regions.delete(name); // to the end of the line: this is the newest
          regions.set(name, has);
          return;
        }
        if (!ready.includes(name)) return;
        regions.delete(name);
        void read(name);
        for (const old of [...regions.keys()].slice(0, -KEPT)) regions.delete(old);
      },
      subscribe(fn: () => void) {
        listeners.add(fn);
        return () => void listeners.delete(fn);
      },
    },
    /** The files that may be read now. What failed is tried again. */
    offer(files: readonly string[], addressOf: (name: string) => string) {
      [ready, address] = [files, addressOf];
      shelf.want("core");
      shelf.again();
      for (const [name, r] of regions) if (r === "failed") regions.delete(name);
      for (const fn of listeners) fn();
    },
  };
}
