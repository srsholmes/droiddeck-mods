import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { readdirSync, readFileSync, statSync } from "node:fs";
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
  // One for each sheet the mod may ever write.
  const most = Number(/MaxSheets = (\d+)/.exec(readFileSync(join(mod, "../../packages/hollow/csharp/ArtCopier.cs"), "utf8"))![1]);
  const sheets = readdirSync(art).filter((file) => file.endsWith(".png"));
  expect(sheets.sort()).toEqual(Array.from({ length: most }, (_, i) => `sheet-${i}.png`).sort());
});
