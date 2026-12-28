import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const root = join(import.meta.dirname, "../../..");
const text = (path: string) => readFileSync(join(root, path), "utf8");

test("the shipped DLLs were built from this source: run game-src/build.sh after changing it", () => {
  const listed = text("mods/ff9/game-src/built.sha256")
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
  for (const folder of ["game-link/csharp35", "mods/ff9/game-src/loader", "mods/ff9/game-src/mod"])
    for (const file of readdirSync(join(root, folder)).filter((f) => f.endsWith(".cs"))) expect(listed.map(([, path]) => path)).toContain(`${folder}/${file}`);
});

test("the version is the same everywhere", () => {
  const { version } = JSON.parse(text("mods/ff9/companion.json")) as { version: string };
  expect(text("mods/ff9/game/DroidDeckCompanion/ModDescription.xml")).toContain(`<Version>${version}</Version>`);
  expect(text("mods/ff9/game-src/mod/Entry.cs")).toContain(`ModVersion = "${version}"`);
});
