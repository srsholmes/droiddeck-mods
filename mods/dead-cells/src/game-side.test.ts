import { readdirSync } from "node:fs";
import { join } from "node:path";
import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { expect, test } from "vitest";

const mod = join(import.meta.dirname, "..");
const shipped = "game/coremod/mods/DeadCellsCompanion";

test("the shipped mod was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src/src", "game-src/core"], shared: ["game-link/csharp"] }));

test("version and port are the same on both sides", () => {
  for (const file of ["game-src/modinfo.json", `${shipped}/modinfo.json`]) checkVersion(mod, { file, pattern: /"version": "([^"]+)"/ });
  checkPort(mod, { file: "game-src/src/CompanionMod.cs", pattern: /Port = (\d+)/ });
});

test("nothing of the game or the loader in the package: only our mod", () => {
  expect(readdirSync(join(mod, shipped)).sort()).toEqual(["DeadCellsCompanion.dll", "modinfo.json"]);
});
