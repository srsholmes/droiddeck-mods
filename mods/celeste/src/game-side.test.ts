import { readdirSync } from "node:fs";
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

test("nothing of the game in the package: only the starter and an empty log", () => {
  expect(readdirSync(join(mod, "game")).sort()).toEqual(["DroidDeckCeleste", "DroidDeckCeleste.exe"]);
  expect(readdirSync(join(mod, "game/DroidDeckCeleste"))).toEqual(["companion.log"]);
});
