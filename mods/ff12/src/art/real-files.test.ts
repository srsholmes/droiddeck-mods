import { readBlocks } from "@mods/art";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { readLibrary } from "./library.ts";
import { readRegion, readSymbols } from "./region.ts";

/** Runs only with FF12_CACHE=<your copy of x64/FF12DS/cache from the device>: do the readers take the real game's files? */
const cache = process.env.FF12_CACHE ?? "";
const open = (name: string) => readBlocks(Uint8Array.from(readFileSync(join(cache, name))).buffer);

test.skipIf(!existsSync(join(cache, "core.bin")) || !cache)("the real core.bin and every region", async () => {
  const core = open("core.bin");
  const load = (key: string) => core.get(key)?.() ?? Promise.reject(new Error("not there"));
  const library = await readLibrary(load);
  expect(library.problems).toEqual([]);
  expect(readSymbols(await load("symbols"))).toHaveLength(29);
  expect(library.boards.map((b) => [b?.width, b?.height])).toEqual(Array.from({ length: 12 }, () => [24, 24]));
  expect(library.jobs.every(Boolean)).toBe(true);
  for (const file of readdirSync(cache).filter((f) => /^map\d+\.bin$/.test(f))) {
    const map = open(file).get("map");
    if (!map) continue;
    const { sheets } = readRegion(await map());
    const names = library.layouts[Number(file.slice(3, 5))]?.places.map((p) => p.map).sort((a, b) => a - b);
    expect(names, file).toEqual(sheets.map((s) => s.map).sort((a, b) => a - b));
  }
});
