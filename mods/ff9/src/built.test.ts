import { checkBuilt, checkPort, checkVersion } from "@mods/cli/testing";
import { join } from "node:path";
import { test } from "vitest";

const mod = join(import.meta.dirname, "..");

test("the shipped DLLs were built from this source: run game-src/build.sh after changing it", () =>
  checkBuilt(mod, { folders: ["game-src/loader", "game-src/mod"], shared: ["game-link/csharp35"], only: /\.cs$/ }));

test("version and port are the same everywhere", () => {
  checkVersion(mod, { file: "game/DroidDeckCompanion/ModDescription.xml", pattern: /<Version>([^<]+)<\/Version>/ });
  checkVersion(mod, { file: "game-src/mod/Entry.cs", pattern: /ModVersion = "([^"]+)"/ });
  checkPort(mod, { file: "game-src/mod/Entry.cs", pattern: /Port = (\d+)/ });
});
