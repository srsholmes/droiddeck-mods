import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const mod = join(import.meta.dirname, "..");
const plugin = "game-src/plugin/Plugin.cs";

test("the shipped DLL was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src/core", "game-src/plugin"], shared: ["game-link/csharp", "packages/hollow/csharp"] }));

test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: plugin, pattern: /Version = "([^"]+)"/ });
  checkPort(mod, { file: plugin, pattern: /\bPort = (\d+)/ });
});

test("no game art in the package: the sheets are empty placeholders the mod replaces", () => {
  const art = join(mod, "game/BepInEx/plugins/DroidDeckHollowKnight/art");
  for (const file of readdirSync(art)) expect(statSync(join(art, file)).size).toBeLessThan(200);
});
