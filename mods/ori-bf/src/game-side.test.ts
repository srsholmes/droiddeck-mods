import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { moves, skillTextures, story } from "./data/abilities.ts";
import { kindOf } from "./data/kinds.ts";

const mod = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(mod, file), "utf8");

test("the shipped DLL was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src/core", "game-src/plugin"], shared: ["game-link/csharp35"] }));

test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/plugin/Plugin.cs", pattern: /Version = "([^"]+)"/ });
  checkPort(mod, { file: "game-src/plugin/Watcher.cs", pattern: /\bPort = (\d+)/ });
});

const names = read("game-src/core/PictureNames.cs");

test("the game side copies every picture the page asks for", () => {
  const kinds = Array.from({ length: 24 }, (_, i) => kindOf(i)?.texture);
  const wanted = [...kinds, ...[...Object.values(moves), ...Object.values(story)].map((a) => a.texture), ...Object.values(skillTextures)];
  const copied = new Set(names.match(/[\w]+/g));
  expect(wanted.filter((t) => t && !copied.has(t))).toEqual([]);
});

test("no game art in the package: an empty file for every one the game side writes, so that Undo removes them", () => {
  const files = readdirSync(join(mod, "game/ori-bf-companion"));
  const maps = [...names.matchAll(/Pair\("(\w+)", "/g)].map((m) => `map-${m[1]}.bin`);
  expect(files.sort()).toEqual(["art.bin", "companion.log", ...maps].sort());
  for (const file of files) expect(statSync(join(mod, "game/ori-bf-companion", file)).size).toBe(0);
});
