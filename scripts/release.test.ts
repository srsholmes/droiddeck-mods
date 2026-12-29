import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { affected, root } from "./mods.ts";
import { catalogEntry, installList, type Released } from "./release.ts";

const mod = (id: string, name: string): Released => ({
  folder: id,
  manifest: { id, name, version: "0.1.2", author: "me", description: "d", games: [{ steam: 5 }], permissions: ["game-files:read", "commands"] },
  sha256: createHash("sha256").update(`zip of ${id}`).digest("hex"),
  size: 13,
});
const all = [mod("hades", "Hades"), mod("hades2", "Hades II"), mod("dont-starve", "Don't Starve")];

test("affected: a mod's files only affect that mod, shared code affects all", () => {
  const folders = ["ff6", "hades", "hades2"];
  expect(affected(["mods/hades2/src/app.tsx", "README.md"], folders)).toEqual(["hades2"]);
  expect(affected(["mods/hades2/src/app.tsx", "packages/ui/src/tabs.tsx"], folders)).toEqual(folders);
  expect(affected(["mods/deleted/README.md"], folders)).toEqual([]);
  expect(affected(["mods/hades2/package.json", ".github/workflows/check.yml"], folders)).toEqual(["hades2"]);
});

test("affected: a lockfile that only grew is a new mod's, any other change affects all", () => {
  const folders = ["hades2", "ff7"];
  const files = ["mods/ff7/package.json", "bun.lock"];
  const head = "--- a/bun.lock\n+++ b/bun.lock\n@@ -1 +1,2 @@\n";
  expect(affected(files, folders, `${head} "a": 1,\n+"mods/ff7": {},\n`)).toEqual(["ff7"]);
  expect(affected(files, folders, `${head}-"react": "19.0.0",\n+"react": "19.1.0",\n`)).toEqual(folders);
  expect(affected(files, folders)).toEqual(folders);
  expect(affected(["bun.lock"], folders)).toEqual(folders);
});

test("catalogEntry points at the release that never changes", () => {
  const entry = catalogEntry(all[1]!, "me/mods");
  expect(entry.url).toBe("https://github.com/me/mods/releases/download/hades2-0.1.2/hades2-0.1.2.ddcompanion");
  expect(entry).toMatchObject({ games: [5], gameNames: { "5": "Hades II" }, permissions: ["commands", "game-files:read"], size: 13 });
});

describe("install.sh", () => {
  /** A release in a folder, an empty home, and a stand-in for adb. */
  function setup(opts: { storage?: boolean; adb?: boolean } = {}) {
    const dir = mkdtempSync(join(tmpdir(), "install-"));
    for (const d of ["release", "home", "bin", "cwd"]) mkdirSync(join(dir, d));
    for (const { manifest } of all) writeFileSync(join(dir, "release", `${manifest.id}.ddcompanion`), `zip of ${manifest.id}`);
    writeFileSync(join(dir, "release/companions.txt"), installList(all));
    if (opts.storage) mkdirSync(join(dir, "home/Storage/Download"), { recursive: true });
    // like the real adb, it reads what is left on stdin
    writeFileSync(join(dir, "bin/adb"), `#!/bin/sh\ncat >/dev/null\necho "$*" >>"${dir}/adb.log"\nexit ${opts.adb ? 0 : 1}\n`);
    chmodSync(join(dir, "bin/adb"), 0o755);
    const run = (...args: string[]) =>
      spawnSync("sh", ["-s", "--", ...args], {
        input: readFileSync(join(root, "install.sh")), // through a pipe, as with curl
        cwd: join(dir, "cwd"),
        encoding: "utf8",
        env: { PATH: `${dir}/bin:${process.env.PATH}`, HOME: join(dir, "home"), DD_COMPANIONS_URL: `file://${dir}/release` },
      });
    return { dir, run, imports: join(dir, "home/Storage/Download/DroidDeck/Companions") };
  }

  test("lists the companions when no name is given", () => {
    const done = setup().run();
    expect(done.status).toBe(0);
    expect(done.stdout).toMatch(/dont-starve +Don't Starve \(0\.1\.2\)/);
  });

  test("on the handheld: puts the files in the import folder, over older ones", () => {
    const { run, imports } = setup({ storage: true });
    mkdirSync(imports, { recursive: true });
    writeFileSync(join(imports, "hades2.ddcompanion"), "old");
    const done = run("hades2", "dont-starve");
    expect(done.stderr).toBe("");
    expect(done.status).toBe(0);
    expect(readFileSync(join(imports, "hades2.ddcompanion"), "utf8")).toBe("zip of hades2");
    expect(existsSync(join(imports, "dont-starve.ddcompanion"))).toBe(true);
    expect(existsSync(join(imports, "hades.ddcompanion"))).toBe(false);
  });

  test("all", () => {
    const { run, imports } = setup({ storage: true });
    expect(run("all").status).toBe(0);
    for (const { manifest } of all) expect(existsSync(join(imports, `${manifest.id}.ddcompanion`))).toBe(true);
  });

  test("on a computer: copies every file with adb", () => {
    const { dir, run } = setup({ adb: true });
    const done = run("hades", "hades2");
    expect(done.status).toBe(0);
    const log = readFileSync(join(dir, "adb.log"), "utf8");
    for (const id of ["hades", "hades2"]) expect(log).toContain(`${id}.ddcompanion /sdcard/Download/DroidDeck/Companions/${id}.ddcompanion`);
    expect(done.stdout).toContain("More > Companions");
  });

  test("without a handheld: keeps the file here and says so", () => {
    const { dir, run } = setup();
    const done = run("hades");
    expect(done.status).toBe(0);
    expect(done.stdout).toContain("No handheld found");
    expect(existsSync(join(dir, "cwd/hades.ddcompanion"))).toBe(true);
  });

  test("an unknown name or a wrong download changes nothing", () => {
    const { dir, run, imports } = setup({ storage: true });
    const unknown = run("hades", "hade");
    expect(unknown.status).toBe(1);
    expect(unknown.stderr).toContain('no companion called "hade"');
    writeFileSync(join(dir, "release/hades2.ddcompanion"), "broken");
    const wrong = run("hades", "hades2");
    expect(wrong.status).toBe(1);
    expect(wrong.stderr).toContain("hades2 did not download correctly");
    expect(existsSync(imports)).toBe(false);
  });
});
