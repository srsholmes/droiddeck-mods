import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

const MAX_PICTURE = 1024 * 1024;
/** Both screens in one picture, made by `companion both`. */
export const BOTH = "docs/screenshots/both-screens.jpg";

export const BACK = "[← All companions](../../README.md#the-companions)";

/** What a player needs from a mod's README: a picture of both screens, the line that installs it, and the way back to the other mods. */
export async function checkReadme(dir: string): Promise<string[]> {
  const mod = resolve(dir);
  if (basename(dirname(mod)) !== "mods") return []; // the template has no game to take pictures of
  if (!existsSync(join(mod, "README.md"))) return ["README.md is missing: start from template/README.md"];
  const text = (await readFile(join(mod, "README.md"), "utf8")).replace(/<!--[\s\S]*?-->/g, ""); // nobody sees what is in a comment
  const { id } = JSON.parse(await readFile(join(mod, "companion.json"), "utf8")) as { id: string };
  const problems: string[] = [];

  const pictures = [
    ...[...text.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => ({ alt: m[1], path: m[2]! })),
    ...[...text.matchAll(/<img\b[^>]*>/g)].map(([tag]) => ({ alt: /\balt="([^"]*)"/.exec(tag)?.[1], path: /\bsrc="([^"]*)"/.exec(tag)?.[1] ?? "" })),
  ].map((p) => ({ ...p, path: p.path.replace(/^\.\//, "") }));
  if (pictures[0]?.path !== BOTH)
    problems.push(`README.md: the first picture should be ${BOTH}, both screens of the Thor with the game running. "companion both" makes it`);
  for (const { alt, path } of pictures) {
    if (/^https?:/.test(path)) problems.push(`README.md: ${path} is on another site. Put the picture in docs/screenshots/`);
    else if (!existsSync(join(mod, path))) problems.push(`README.md: ${path} does not exist`);
    else if ((await stat(join(mod, path))).size > MAX_PICTURE) problems.push(`README.md: ${path} is larger than 1 MB`);
    if (!alt?.trim()) problems.push(`README.md: ${path} needs a text saying what it shows`);
  }
  const install = `releases/latest/download/install.sh | sh -s -- ${id}`;
  if (!text.split("\n").some((line) => line.trimEnd().endsWith(install))) problems.push(`README.md: the install line is missing: ... ${install}`);
  if (!text.includes(BACK)) problems.push(`README.md: the link to the main page is missing under the title: ${BACK}`);
  return problems;
}
