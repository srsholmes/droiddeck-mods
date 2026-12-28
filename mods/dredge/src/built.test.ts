import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const mod = join(import.meta.dirname, "..");
const plugin = "game-src/plugin/Plugin.cs";

test("the shipped DLL was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src/core", "game-src/plugin"], shared: ["game-link/csharp"] }));

test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: plugin, pattern: /Version = "([^"]+)"/ });
  checkPort(mod, { file: plugin, pattern: /\bPort = (\d+)/ });
});

test("no game art in the package: the pictures are empty placeholders the mod replaces", () => {
  const art = join(mod, "game/BepInEx/plugins/DroidDeckDredge/art");
  for (const file of readdirSync(art)) expect(statSync(join(art, file)).size).toBeLessThan(200);
});

test("the loader is the 32-bit one: DREDGE is a 32-bit game, and the other one fails without a word", () =>
  expect(readFileSync(join(mod, "companion.json"), "utf8")).toContain("BepInEx_win_x86_5.4.23.6.zip"));
