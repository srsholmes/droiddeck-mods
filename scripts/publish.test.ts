// Runs scripts/release.ts for real in a small repo of its own, with a stand-in for gh that keeps releases in a folder.
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { root } from "./mods.ts";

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
  for (const f of ["scripts/release.ts", "scripts/mods.ts", "install.sh"]) cpSync(join(root, f), join(dir, f));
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
  /** Writes a mod whose package is a text file naming its version. */
  const mod = (id: string, version: string, folder = id) => {
    const at = join(dir, "mods", folder);
    mkdirSync(join(at, "licenses"), { recursive: true });
    const manifest = { id, version, name: `Game ${id}`, author: "me", description: "d", games: [{ steam: 5 }], permissions: [] };
    writeFileSync(join(at, "companion.json"), JSON.stringify(manifest));
    const pack = `mkdir -p dist && echo '${id} ${version}' > dist/${id}-${version}.ddcompanion`;
    writeFileSync(join(at, "package.json"), JSON.stringify({ name: id, scripts: { pack } }));
  };
  const push = () => {
    git("add", "-A");
    git("commit", "-qm", "change");
    git("push", "-q", "origin", "main");
  };
  const release = (command: string) => run("bun", "scripts/release.ts", command);
  const asset = (tag: string, file: string) => readFileSync(join(releases, tag, file), "utf8").trim();

  spawnSync("git", ["init", "-q", "--bare", join(base, "origin.git")]);
  git("init", "-q", "-b", "main");
  git("remote", "add", "origin", join(base, "origin.git"));
  mod("hades", "0.1.0");
  mod("ff7-ds", "0.1.0", "ff7");
  push();
  return { base, dir, releases, git, mod, push, release, asset };
}

test("releases each version once and keeps the newest of every mod in companions", () => {
  const { dir, releases, mod, push, release, asset } = repo();
  expect(release("publish")).toMatchObject({ status: 0 });
  expect(readdirSync(releases).sort()).toEqual(["companions", "ff7-ds-0.1.0", "hades-0.1.0"]);

  mod("hades", "0.1.1");
  rmSync(join(dir, "mods/ff7"), { recursive: true });
  push();
  const second = release("publish");
  expect(second.out).toContain("released hades-0.1.1");
  expect(asset("hades-0.1.0", "hades-0.1.0.ddcompanion")).toBe("hades 0.1.0");
  expect(asset("companions", "hades.ddcompanion")).toBe("hades 0.1.1");
  expect(existsSync(join(releases, "companions/ff7-ds.ddcompanion"))).toBe(false);
  expect(asset("companions", "companions.txt")).toMatch(/^hades\t0\.1\.1\t[0-9a-f]{64}\tGame hades$/);
  expect(release("publish").out).toContain("already released hades-0.1.1");
});

test("a run for an older commit leaves the newer files alone", () => {
  const { git, mod, push, release, asset } = repo();
  mod("hades", "0.1.1");
  push();
  expect(release("publish").status).toBe(0);
  git("checkout", "-q", "HEAD~1");
  const late = release("publish");
  expect(late.status).toBe(0);
  expect(late.out).toContain("newer commit");
  expect(asset("companions", "hades.ddcompanion")).toBe("hades 0.1.1");
});

test("a release that was cut off halfway is made again", () => {
  const { releases, release, asset } = repo();
  for (const tag of ["hades-0.1.0", "companions"]) {
    mkdirSync(join(releases, tag));
    writeFileSync(join(releases, tag, ".draft"), "");
  }
  expect(release("publish")).toMatchObject({ status: 0 });
  expect(existsSync(join(releases, "hades-0.1.0/.draft"))).toBe(false);
  expect(asset("hades-0.1.0", "hades-0.1.0.ddcompanion")).toBe("hades 0.1.0");
  expect(existsSync(join(releases, "companions/.draft"))).toBe(false);
});

test("when GitHub cannot be reached it says that, and does not try to release", () => {
  const { base, releases, release } = repo();
  writeFileSync(join(base, "offline"), "");
  const done = release("publish");
  expect(done.status).not.toBe(0);
  expect(done.out).toContain("release list");
  expect(readdirSync(releases)).toEqual([]);
});

test("two mods with the same id are refused", () => {
  const { mod, push, release } = repo();
  mod("hades", "0.1.0", "hades-copy");
  push();
  const done = release("build");
  expect(done.status).not.toBe(0);
  expect(done.out).toContain('"hades"');
});

test("guard: whatever is in the package needs a new version, the rest does not", () => {
  const { dir, git, mod, push, release } = repo();
  git("tag", "hades-0.1.0");
  const change = (file: string) => {
    mkdirSync(join(dir, "mods/hades", file, ".."), { recursive: true });
    writeFileSync(join(dir, "mods/hades", file), `${Math.random()}`);
    push();
    const { status } = release("guard");
    git("tag", "-f", "hades-0.1.0");
    return status;
  };
  for (const file of ["README.md", "docs/plan.md", "src/app.test.tsx", "src/logic/run.test.ts"]) expect(change(file), file).toBe(0);
  for (const file of ["src/app.tsx", "game/a.lua", "public/a.svg", "licenses/font.txt", "LICENSE", "NOTICES.md"]) expect(change(file), file).toBe(1);
  writeFileSync(join(dir, "mods/hades/src/app.tsx"), "new");
  mod("hades", "0.1.1");
  push();
  expect(release("guard").status).toBe(0);
});
