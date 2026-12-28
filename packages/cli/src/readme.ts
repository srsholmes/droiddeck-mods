import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

const MAX_PICTURE = 1024 * 1024;

/** What a player needs from a mod's README: pictures of the bottom screen, and the line that installs it. */
export async function checkReadme(dir: string): Promise<string[]> {
  const mod = resolve(dir);
  if (basename(dirname(mod)) !== "mods") return []; // the template has no game to take pictures of
  if (!existsSync(join(mod, "README.md"))) return ["README.md is missing: start from template/README.md"];
  const text = await readFile(join(mod, "README.md"), "utf8");
  const { id } = JSON.parse(await readFile(join(mod, "companion.json"), "utf8")) as { id: string };
  const problems: string[] = [];

  const pictures = [...text.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)|<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => ({ alt: m[1], path: m[2] ?? m[3]! }));
  if (!pictures.some((p) => p.path.startsWith("docs/screenshots/")))
    problems.push("README.md: no picture from docs/screenshots/. Show the companion on the Thor, with the game running");
  for (const { alt, path } of pictures) {
    if (/^https?:/.test(path)) problems.push(`README.md: ${path} is on another site. Put the picture in docs/screenshots/`);
    else if (!existsSync(join(mod, path))) problems.push(`README.md: ${path} does not exist`);
    else if ((await stat(join(mod, path))).size > MAX_PICTURE) problems.push(`README.md: ${path} is larger than 1 MB`);
    if (alt === "") problems.push(`README.md: ${path} needs a text saying what it shows`);
  }
  const install = `releases/latest/download/install.sh | sh -s -- ${id}`;
  if (!text.split("\n").some((line) => line.trimEnd().endsWith(install))) problems.push(`README.md: the install line is missing: ... ${install}`);
  return problems;
}
