import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const root = join(import.meta.dirname, "../../..");
const mod = "mods/hollow-knight";
const text = (path: string) => readFileSync(join(root, path), "utf8");

test("the shipped DLL was built from this source: run game-src/build.sh after changing it", () => {
  const listed = text(`${mod}/game-src/built.sha256`)
    .trim()
    .split("\n")
    .map((line) => line.split(/\s+/) as [string, string]);
  const now = listed.map(([, path]) => [
    createHash("sha256")
      .update(readFileSync(join(root, path)))
      .digest("hex"),
    path,
  ]);
  expect(now).toEqual(listed);
  for (const folder of ["core", "plugin"])
    for (const file of readdirSync(join(root, mod, "game-src", folder))) expect(listed.map(([, path]) => path)).toContain(`${mod}/game-src/${folder}/${file}`);
});

test("the version is the same everywhere", () => {
  const { version } = JSON.parse(text(`${mod}/companion.json`)) as { version: string };
  expect(text(`${mod}/game-src/plugin/Plugin.cs`)).toContain(`Version = "${version}"`);
});

test("no game art in the package: the sheets are empty placeholders the mod replaces", () => {
  const art = join(root, mod, "game/BepInEx/plugins/DroidDeckHollowKnight/art");
  for (const file of readdirSync(art)) expect(statSync(join(art, file)).size).toBeLessThan(200);
});
