import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

export const root = join(import.meta.dirname, "..");

/** The folders in mods/ that hold a companion, sorted. */
export async function modFolders(): Promise<string[]> {
  return (await readdir(join(root, "mods"))).filter((id) => existsSync(join(root, "mods", id, "companion.json"))).sort();
}

/**
 * The mods that a change to `files` can affect: only its own for a file in mods/<folder>, all of them for anything shared.
 * `lockfile` is the diff of bun.lock. A new mod adds lines to it; only a changed or removed line can give another mod other libraries.
 */
export function affected(files: readonly string[], folders: readonly string[], lockfile = ""): string[] {
  const own = files.map((f) => /^mods\/([^/]+)\//.exec(f)?.[1]);
  const onlyNew = lockfile !== "" && !/^-(?!-- )/m.test(lockfile);
  const noCode = (f: string) => /^[^/]+\.md$/.test(f) || f.startsWith(".github/") || (f === "bun.lock" && onlyNew);
  if (files.some((f, i) => own[i] === undefined && !noCode(f))) return [...folders];
  return folders.filter((id) => own.includes(id));
}
