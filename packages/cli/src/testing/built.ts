import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, "../../../..");

interface Built {
  /** Source folders inside the mod, such as "game-src/core". Every file in them must be in the list. */
  folders: readonly string[];
  /** Shared source folders, from the top of the repo: "game-link/csharp35". */
  shared?: readonly string[];
  /** Which files are source, when a folder holds others too: /\.cs$/. */
  only?: RegExp;
  /** Where the paths in the list start. */
  repo?: string;
}

/**
 * Throws unless game-src/built.sha256 names every source file, nothing in it has changed since, and it holds a file of
 * game/, the part that ships. The mod's build script writes the list, from the top of the repo:
 *   shasum -a 256 game-link/csharp/*.cs mods/<id>/game-src/core/* mods/<id>/game/<the built file>
 */
export function checkBuilt(modDir: string, { folders, shared = [], only = /./, repo = root }: Built): void {
  const file = join(modDir, "game-src/built.sha256");
  if (!existsSync(file)) throw new Error("game-src/built.sha256 is missing: let the build script write it");
  const listed = readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => /^([0-9a-f]{64})\s+\*?(.+)$/.exec(line) ?? fail(`not a line of shasum: ${line}`))
    .map(([, hash, path]) => ({ hash: hash!, path: resolve(repo, path!) }));
  const name = (path: string) => relative(repo, path).replaceAll(sep, "/");
  const problems: string[] = [];
  for (const { hash, path } of listed) {
    if (!existsSync(path)) problems.push(`${name(path)} is gone`);
    else if (createHash("sha256").update(readFileSync(path)).digest("hex") !== hash) problems.push(`${name(path)} has changed`);
  }
  const known = new Set(listed.map((l) => l.path));
  for (const folder of [...folders.map((f) => join(modDir, f)), ...shared.map((f) => join(repo, f))])
    for (const path of sources(resolve(folder)).filter((p) => only.test(p))) if (!known.has(path)) problems.push(`${name(path)} is not in the list`);
  const shipped = resolve(modDir, "game") + sep;
  if (![...known].some((path) => path.startsWith(shipped))) problems.push("the list holds no file of game/, so nothing ties it to what ships");
  if (problems.length) fail(`run the build script in game-src/ again:\n  ${problems.join("\n  ")}`);
}

/** Every file below a folder, without what editors and compilers leave behind. */
function sources(folder: string): string[] {
  return readdirSync(folder)
    .filter((n) => !n.startsWith(".") && n !== "bin" && n !== "obj")
    .map((n) => join(folder, n))
    .flatMap((path) => (statSync(path).isDirectory() ? sources(path) : [path]));
}

interface Place {
  /** From the mod's folder. */
  file: string;
  /** Its first group is the value: /Version = "([^"]+)"/. */
  pattern: RegExp;
}

/** Throws unless the version in a file of the game side is the one of companion.json, everywhere the pattern finds it. */
export function checkVersion(modDir: string, place: Place): void {
  same(modDir, place, "version", manifest(modDir).version);
}

/** The same for the port of the link. */
export function checkPort(modDir: string, place: Place): void {
  const { link } = manifest(modDir);
  same(modDir, place, "port", (link?.listen ?? link?.connect ?? fail("companion.json has no link")).split(":").pop()!);
}

const manifest = (modDir: string) =>
  JSON.parse(readFileSync(join(modDir, "companion.json"), "utf8")) as { version: string; link?: { listen?: string; connect?: string } };

function same(modDir: string, { file, pattern }: Place, what: string, wanted: string) {
  const all = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
  const found = [...readFileSync(join(modDir, file), "utf8").matchAll(all)].map((m) => m[1]);
  if (!found.length) fail(`${file}: nothing matches ${pattern}`);
  for (const value of found) if (value !== wanted) fail(`${file}: ${what} ${value}, but companion.json says ${wanted}`);
}

function fail(message: string): never {
  throw new Error(message);
}
