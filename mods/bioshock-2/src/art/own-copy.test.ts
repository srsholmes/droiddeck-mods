// The page's readers against your own copy of the game in game-files/. Skipped without one.
import { existsSync, openSync, readdirSync, readSync } from "node:fs";
import { join } from "node:path";
import { openFlash, toTrueType, type Source } from "@mods/bioshock-files";
import { expect, test } from "vitest";
import { nameOf } from "../logic/words.ts";
import { readCut, roomsOf } from "./store.ts";

const folder = join(import.meta.dirname, "../../game-files/ContentBaked/pc/FlashMovies");
const here = existsSync(join(folder, "sharedlibrary.swf"));
function source(file: string): Source {
  const fd = openSync(join(folder, file), "r");
  return {
    async read(at, length) {
      const bytes = new Uint8Array(length);
      return bytes.subarray(0, readSync(fd, bytes, 0, length, at));
    },
    close() {},
  };
}

test.runIf(here)("every picture the page uses is there", async () => {
  const s = source("sharedlibrary.swf");
  const flash = await openFlash(s);
  const { PIECES } = await import("../parts/pieces.ts");
  for (const name of [...Object.values(PIECES), "PlayerRivetGun", "Rivet_Ammo", "PlayerDrill", "Drill_Ammo", "ElectroBoltBasicPlasmid", "EveSaver_Tonic"]) {
    const cut = flash.picture(name);
    expect(cut, name).toBeDefined();
    const rgba = await readCut(s, cut!, { x: 0, y: 0, width: Math.min(cut!.width, 64), height: Math.min(cut!.height, 64) });
    expect(
      rgba.some((v) => v > 0),
      name,
    ).toBe(true);
  }
  expect(nameOf({ id: "Rivet_Ammo" })).toBe("Rivet Ammo");
});
test.runIf(here)("no plasmid, tonic, weapon or ammunition with a picture is left out", async () => {
  const flash = await openFlash(source("sharedlibrary.swf"));
  const icons = [...flash.names.keys()].filter((n) => /^(?!HUD_).*(_Tonic|Plasmid|Ammo)$|^Player[A-Z]/.test(n));
  expect(icons.length).toBeGreaterThan(50);
  expect(icons.filter((n) => !flash.picture(n))).toEqual([]);
});
test.runIf(here)("the lettering becomes a font", async () => {
  const flash = await openFlash(source("fonts.swf"));
  for (const name of ["LHF Bell Boy", "Century Gothic"]) expect(toTrueType(flash.fonts.get(name)!).length).toBeGreaterThan(10_000);
});
test.runIf(here)("every map of the story has rooms", async () => {
  const files = readdirSync(folder).filter((f) => /^maps_.*\.swf$/.test(f));
  expect(files.length).toBeGreaterThan(8);
  for (const file of files) expect(roomsOf(await openFlash(source(file))).size, file).toBeGreaterThan(0);
});
