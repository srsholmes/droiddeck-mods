import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { expect, test } from "vitest";

const mod = join(import.meta.dirname, "..");

test("the shipped launcher was built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src/core", "game-src/launcher"], shared: ["game-link/csharp"] }));

test("version and port are the same on both sides", () => {
  checkVersion(mod, { file: "game-src/launcher/Program.cs", pattern: /Version = "(\d+\.\d+\.\d+)"/ });
  checkPort(mod, { file: "game-src/launcher/Watcher.cs", pattern: /Port = (\d+)/ });
});

test("no map and no game art in the package: every piece is an empty placeholder with a name DroidDeck can remove", () => {
  const folder = join(mod, "game/DroidDeckTerraria/map");
  const files = readdirSync(folder).filter((f) => f.endsWith(".png"));
  expect(files).toHaveLength(14 * 4);
  for (const file of files) expect(statSync(join(folder, file)).size).toBeLessThan(200);
});
