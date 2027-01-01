// Runs scripts/release.ts for real in a small repo of its own, with a stand-in for gh that keeps releases in a folder.
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { root } from "./mods.ts";
import { versionsOf } from "./release.ts";

vi.setConfig({ testTimeout: 60_000 }); // each test packs and releases several times

/** Not on Windows: a script without .exe is not found there, so the real gh would be called instead of the stand-in. */
const publishes = test.skipIf(process.platform === "win32");

/** One folder per release: its files, and .draft when it was never published. */
const GH = `#!/usr/bin/env bun
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
const [, verb, ...rest] = process.argv.slice(2);
const dir = process.env.RELEASES;
const fail = (why) => { console.error(why); process.exit(1); };
if (existsSync(join(dir, "../offline"))) fail("could not reach api.github.com");
const tag = rest[0];
const at = join(dir, tag);
const files = rest.slice(1).filter((a, i, all) => a.startsWith("/") && !["--notes-file", "-O"].includes(all[i - 1]));
if (verb === "list") console.log(JSON.stringify(readdirSync(dir).map((t) => ({ tagName: t, isDraft: existsSync(join(dir, t, ".draft")) }))));
else if (verb === "create") {
  if (existsSync(at)) fail("a release with the same tag name already exists: " + tag);
  mkdirSync(at);
  for (const f of files) cpSync(f, join(at, basename(f)));
  writeFileSync(at + "/../../notes-" + tag, rest[rest.indexOf("--notes") + 1] ?? "");
  Bun.spawnSync(["git", "tag", tag]);
} else if (!existsSync(at)) fail("release not found");
else if (verb === "view") console.log(readdirSync(at).filter((f) => f !== ".draft").join("\\n"));
else if (verb === "download") {
  const file = join(at, rest[rest.indexOf("-p") + 1]);
  if (!existsSync(file)) fail("no assets match the file pattern");
  cpSync(file, rest[rest.indexOf("-O") + 1]);
} else if (verb === "upload") for (const f of files) cpSync(f, join(at, basename(f)));
else if (verb === "delete-asset") rmSync(join(at, rest[1]));
else if (verb === "delete") rmSync(at, { recursive: true });
else if (verb !== "edit") fail("the stand-in does not know " + verb);
`;

function repo() {
  const base = mkdtempSync(join(tmpdir(), "publish-"));
  const dir = join(base, "repo");
  const releases = join(base, "releases");
  for (const d of ["repo/scripts", "releases", "bin"]) mkdirSync(join(base, d), { recursive: true });
  for (const f of ["scripts/release.ts", "scripts/mods.ts", "scripts/versions.ts", "install.sh"]) cpSync(join(root, f), join(dir, f));
  writeFileSync(join(base, "bin/gh"), GH);
  chmodSync(join(base, "bin/gh"), 0o755);
  writeFileSync(join(dir, ".gitignore"), "dist\n");

  const run = (...cmd: string[]) => {
    const env = { ...process.env, PATH: `${base}/bin:${process.env.PATH}`, RELEASES: releases, GITHUB_REPOSITORY: "me/mods" };
    const done = spawnSync(cmd[0]!, cmd.slice(1), { cwd: dir, encoding: "utf8", env });
    return { status: done.status, out: `${done.stdout}${done.stderr}` };
  };
  const git = (...args: string[]) => {
    const done = run("git", "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", ...args);
    if (done.status) throw new Error(done.out);
    return done.out.trim();
  };
  const write = (file: string, text: string) => {
    mkdirSync(join(dir, file, ".."), { recursive: true });
    writeFileSync(join(dir, file), text);
  };
  /** Writes a mod whose package holds its game folder, the shared package and the "library" from bun.lock. */
  const mod = (id: string, version: string, folder = id) => {
    const manifest = { id, version, name: `Game ${id}`, author: "me", description: "d", games: [{ steam: 5 }], permissions: [] };
    write(`mods/${folder}/companion.json`, JSON.stringify(manifest));
    write(`mods/${folder}/game/a.lua`, "first");
    const copy = "rm -rf dist && mkdir -p dist/p && cp -r companion.json game ../../packages/ui/ui.js ../../bun.lock dist/p";
    const pack = `${copy} && cd dist/p && zip -qr ../${id}-${version}.ddcompanion .`;
    write(`mods/${folder}/package.json`, JSON.stringify({ name: id, scripts: { pack }, dependencies: { "@mods/ui": "workspace:*" } }));
  };
  const push = (message = "change") => {
    git("add", "-A");
    git("commit", "-qm", message);
    git("push", "-q", "origin", "main");
  };
  const release = (command: string) => run("bun", "scripts/release.ts", command);
  const asset = (tag: string, file: string) => readFileSync(join(releases, tag, file), "utf8").trim();
  /** The version inside a package. */
  const versionIn = (tag: string, id: string) =>
    JSON.parse(run("unzip", "-p", join(releases, tag, `${tag === "companions" ? id : tag}.ddcompanion`), "companion.json").out).version;
  const tags = () => readdirSync(releases).sort();

  spawnSync("git", ["init", "-q", "--bare", join(base, "origin.git")]);
  git("init", "-q", "-b", "main");
  git("remote", "add", "origin", join(base, "origin.git"));
  write("packages/ui/package.json", JSON.stringify({ name: "@mods/ui" }));
  write("packages/ui/ui.js", "ui 1");
  write("bun.lock", "react 19.0.0");
  mod("hades", "0.1.0");
  mod("ff7-ds", "0.1.5", "ff7");
  push();
  return { base, dir, releases, git, write, mod, push, release, asset, versionIn, tags };
}

const FIRST = ["companions", "ff7-ds-0.1.5", "hades-0.1.0"];

publishes("the first release of a mod has the version in its companion.json", () => {
  const { release, tags, asset } = repo();
  expect(release("publish")).toMatchObject({ status: 0 });
  expect(tags()).toEqual(FIRST);
  expect(asset("companions", "companions.txt")).toMatch(/^ff7-ds\t0\.1\.5\t[0-9a-f]{64}\tGame ff7-ds\nhades\t0\.1\.0\t[0-9a-f]{64}\tGame hades$/);
});

publishes("only the mod that changed gets a new version, and companions still holds all", () => {
  const { base, write, push, release, tags, versionIn, asset } = repo();
  release("publish");
  write("mods/hades/game/a.lua", "second");
  push("fix(hades): the boss's name");
  expect(release("publish")).toMatchObject({ status: 0 });
  expect(tags()).toEqual([...FIRST, "hades-0.1.1"]);
  expect(versionIn("hades-0.1.1", "hades")).toBe("0.1.1");
  expect(versionIn("hades-0.1.0", "hades")).toBe("0.1.0");
  expect(versionIn("companions", "hades")).toBe("0.1.1");
  expect(versionIn("companions", "ff7-ds")).toBe("0.1.5");
  expect(asset("companions", "companions.txt")).toContain("hades\t0.1.1\t");
  expect(readFileSync(join(base, "notes-hades-0.1.1"), "utf8")).toContain("- fix(hades): the boss's name");

  write("mods/hades/game/a.lua", "third");
  push("feat(hades): keepsakes");
  release("publish");
  expect(tags()).toContain("hades-0.2.0");
  expect(tags()).not.toContain("ff7-ds-0.1.6");
});

publishes("shared code or a library that ends up in every package releases every mod", () => {
  const { write, push, release, tags } = repo();
  release("publish");
  write("packages/ui/ui.js", "ui 2");
  push("feat(ui): bigger tabs");
  release("publish");
  expect(tags()).toEqual(["companions", "ff7-ds-0.1.5", "ff7-ds-0.2.0", "hades-0.1.0", "hades-0.2.0"]);
  write("bun.lock", "react 19.0.1");
  push("chore: react 19.0.1");
  release("publish");
  expect(tags()).toEqual(expect.arrayContaining(["ff7-ds-0.2.1", "hades-0.2.1"]));
});

publishes("what is not in a package releases nothing", () => {
  const { write, push, release, tags } = repo();
  release("publish");
  write("mods/hades/README.md", "pictures");
  write("mods/hades/src/app.test.tsx", "a test");
  write("package.json", "{}");
  push("feat(hades): only talk");
  expect(release("publish").out).toContain("hades: 0.1.0, no change");
  expect(tags()).toEqual(FIRST);
});

publishes("a higher version in companion.json is taken", () => {
  const { mod, push, release, tags, versionIn } = repo();
  release("publish");
  mod("hades", "1.0.0");
  push("hades: 1.0.0");
  release("publish");
  expect(tags()).toEqual([...FIRST, "hades-1.0.0"]);
  expect(versionIn("companions", "hades")).toBe("1.0.0");
  expect(release("publish").out).toContain("hades: 1.0.0, no change");
});

publishes("a mod that is gone leaves companions, its own releases stay", () => {
  const { dir, releases, push, release, tags } = repo();
  release("publish");
  rmSync(join(dir, "mods/ff7"), { recursive: true });
  push();
  expect(release("publish").status).toBe(0);
  expect(tags()).toEqual(FIRST);
  expect(existsSync(join(releases, "companions/ff7-ds.ddcompanion"))).toBe(false);
});

publishes("build says what a merge would release and publishes nothing", () => {
  const { write, push, release, tags } = repo();
  release("publish");
  write("mods/hades/game/a.lua", "second");
  push("feat: keepsakes");
  const done = release("build");
  expect(done.out).toContain("hades: 0.1.0 -> 0.2.0");
  expect(done.out).toContain("ff7-ds: 0.1.5, no change");
  expect(tags()).toEqual(FIRST);
});

publishes("a run for an older commit leaves the newer files alone", () => {
  const { git, write, push, release, versionIn, tags } = repo();
  write("mods/hades/game/a.lua", "second");
  push();
  release("publish");
  const before = tags();
  git("checkout", "-q", "HEAD~1");
  const late = release("publish");
  expect(late.status).toBe(0);
  expect(late.out).toContain("newer commit");
  expect(tags()).toEqual(before);
  expect(versionIn("companions", "hades")).toBe("0.1.0");
});

publishes("a release of ours that was cut off is made again, other drafts stay", () => {
  const { releases, release, versionIn } = repo();
  for (const tag of ["hades-0.1.0", "companions", "my-own-notes"]) {
    mkdirSync(join(releases, tag));
    writeFileSync(join(releases, tag, ".draft"), "");
  }
  expect(release("publish")).toMatchObject({ status: 0 });
  for (const tag of ["hades-0.1.0", "companions"]) expect(existsSync(join(releases, tag, ".draft"))).toBe(false);
  expect(versionIn("hades-0.1.0", "hades")).toBe("0.1.0");
  expect(existsSync(join(releases, "my-own-notes/.draft"))).toBe(true);
});

publishes("when GitHub cannot be reached it says that, and does not try to release", () => {
  const { base, release, tags } = repo();
  writeFileSync(join(base, "offline"), "");
  const done = release("publish");
  expect(done.status).not.toBe(0);
  expect(done.out).toContain("release list");
  expect(tags()).toEqual([]);
});

publishes("two mods with the same id are refused", () => {
  const { mod, push, release } = repo();
  mod("hades", "0.1.0", "hades-copy");
  push();
  const done = release("build");
  expect(done.status).not.toBe(0);
  expect(done.out).toContain('"hades"');
});

test("versionsOf: half-life-2 is not a version of half-life", () => {
  expect(versionsOf("half-life", ["half-life-2-0.1.0", "half-life-0.3.0", "half-life-0.3.0-beta", "companions"])).toEqual(["0.3.0"]);
});
