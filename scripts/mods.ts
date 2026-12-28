import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

export const root = join(import.meta.dirname, "..");

/** The folders in mods/ that hold a companion, sorted. */
export async function modFolders(): Promise<string[]> {
  return (await readdir(join(root, "mods"))).filter((id) => existsSync(join(root, "mods", id, "companion.json"))).sort();
}

/** The mods that a change to `files` can affect: only its own for a file in mods/<folder>, all of them for anything shared. */
export function affected(files: readonly string[], folders: readonly string[]): string[] {
  const own = files.map((f) => /^mods\/([^/]+)\//.exec(f)?.[1]);
  const noCode = (f: string) => /^[^/]+\.md$/.test(f);
  if (files.some((f, i) => own[i] === undefined && !noCode(f))) return [...folders];
  return folders.filter((id) => own.includes(id));
}
