import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const root = join(import.meta.dirname, "../../..");
const mod = "mods/terraria";
const text = (path: string) => readFileSync(join(root, path), "utf8");
const manifest = JSON.parse(text(`${mod}/companion.json`)) as { version: string; link: { listen: string } };

test("the shipped launcher was built from this source: run game-src/build.sh after changing it", () => {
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
  for (const folder of ["core", "launcher"])
    for (const file of readdirSync(join(root, mod, "game-src", folder))) expect(listed.map(([, path]) => path)).toContain(`${mod}/game-src/${folder}/${file}`);
});

test("version and port are the same on both sides", () => {
  expect(text(`${mod}/game-src/launcher/Program.cs`)).toContain(`"${manifest.version}"`);
  expect(text(`${mod}/game-src/launcher/Watcher.cs`)).toContain(`Port = ${manifest.link.listen.split(":").pop()}`);
});

test("no map and no game art in the package: every piece is an empty placeholder with a name DroidDeck can remove", () => {
  const folder = join(root, mod, "game/DroidDeckTerraria/map");
  const files = readdirSync(folder).filter((f) => f.endsWith(".png"));
  expect(files).toHaveLength(14 * 4);
  for (const file of files) expect(statSync(join(folder, file)).size).toBeLessThan(200);
});
