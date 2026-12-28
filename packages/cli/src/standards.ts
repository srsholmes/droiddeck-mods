import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

/** What is agreed to differ. AGENTS.md says why; add here only together with it. */
const EXCEPTIONS: Record<string, { id?: string; holder?: string }> = {
  ff7: { id: "ff7-ds" },
  "dead-cells": { holder: "Droid-Deck" },
  ff6: { holder: "Droid-Deck" },
};
const AUTHOR = "Simon Holmes";

const README = ["What it shows", "Needs", "Install", "Undo", "Working on it"];
const DEVICE_TEST = ["1. Back up the save", "2. Install", "3. Check, in this order", "4. If something fails", "5. Turn it off"];
/** Texts every package gets from the build, see page-libraries.txt. */
const FROM_THE_BUILD = ["react-MIT.txt", "valibot-MIT.txt"];

const SOURCE = /\.(ts|tsx|js|jsx|html)$/;
const TEST = /\.test\.tsx?$/;

/** The part of AGENTS.md's "One standard" that a program can check, for one mod's folder. */
export async function checkStandards(dir: string): Promise<string[]> {
  const mod = resolve(dir);
  const folder = basename(mod);
  const isMod = basename(dirname(mod)) === "mods"; // otherwise the template
  const rule = EXCEPTIONS[folder] ?? {};
  const problems: string[] = [];
  const read = async (file: string) => (existsSync(join(mod, file)) ? await readFile(join(mod, file), "utf8") : undefined);
  /** Reads a file that must be there. */
  const need = async (file: string, why: string) => {
    const text = await read(file);
    if (text === undefined) problems.push(`${file} is missing: ${why}`);
    return text;
  };

  const manifest = JSON.parse((await read("companion.json")) ?? "{}") as { id?: string; name?: string; author?: string };
  if (manifest.author !== AUTHOR) problems.push(`companion.json: author is "${manifest.author}", should be "${AUTHOR}"`);
  if (/companion/i.test(manifest.name ?? "")) problems.push(`companion.json: name is "${manifest.name}", should be the game's name without "companion"`);
  const id = rule.id ?? folder;
  if (isMod && manifest.id !== id) problems.push(`companion.json: id is "${manifest.id}", should be "${id}", as the folder`);

  const { name } = JSON.parse((await read("package.json")) ?? "{}") as { name?: string };
  if (isMod && name !== `@mods/${folder}`) problems.push(`package.json: name is "${name}", should be "@mods/${folder}"`);

  const licence = await need("LICENSE", `MIT with "Copyright (c) <year> ${AUTHOR}", or GPL-3.0 when GPL code is used`);
  if (licence !== undefined && !/GNU GENERAL PUBLIC LICENSE\s+Version 3/.test(licence)) {
    const holder = rule.holder ?? AUTHOR;
    if (!licence.includes("Permission is hereby granted, free of charge")) problems.push("LICENSE: neither MIT nor GPL-3.0");
    else if (!new RegExp(`Copyright \\(c\\) \\d{4} ${holder}\\s*$`, "m").test(licence)) problems.push(`LICENSE: no line "Copyright (c) <year> ${holder}"`);
  }
  await need("NOTICES.md", "it names others' work, and whose game this is");
  await need("docs/plan.md", "what the companion does and why it is built this way");
  const licences = existsSync(join(mod, "licenses")) ? await readdir(join(mod, "licenses")) : [];
  for (const file of licences) {
    if (file === "NOTICES.md") problems.push("licenses/NOTICES.md: move it to the mod's root; the build ships that one");
    if (FROM_THE_BUILD.includes(file)) problems.push(`licenses/${file}: delete it, the build adds that text to every package`);
    const font = /^OFL-(.+)\.txt$/.exec(file);
    if (font) problems.push(`licenses/${file}: name it <Font>-OFL.txt`);
  }

  const readme = await need("README.md", "copy the headings from template/README.md");
  if (readme !== undefined) {
    const title = /^# (.+)$/m.exec(readme)?.[1];
    if (!title || /companion/i.test(title)) problems.push(`README.md: the title is "${title ?? ""}", should be the game's name without "companion"`);
    if (!/\*\*Status:/.test(readme.split(/^## /m)[0]!)) problems.push('README.md: no "**Status:" line before the first heading, saying what ran on the Thor');
    problems.push(...headings("README.md", readme, README));
  }
  const test = await need("docs/device-test.md", "copy the headings from template/docs/device-test.md");
  if (test !== undefined) problems.push(...headings("docs/device-test.md", test, DEVICE_TEST));

  for (const file of (await readdir(join(mod, "src"), { recursive: true })).filter((f) => SOURCE.test(f) && !TEST.test(f)).sort())
    problems.push(...sourceProblems(`src/${file}`, (await read(`src/${file}`)) ?? "", folder));

  if (isMod) problems.push(...(await repoProblems(join(mod, "../.."), folder)));
  return problems;
}

/** The headings that must be there, in this order. Others may stand between them. */
export function headings(file: string, text: string, wanted: readonly string[]): string[] {
  // a "# comment" in a code block is no heading, and "saves" is as good as "save"
  const found = [...text.replace(/^```[\s\S]*?^```/gm, "").matchAll(/^## (.+?)\s*$/gm)].map((m) => m[1]!.replace(/^(1\. Back up the save)s$/, "$1"));
  const missing = wanted.filter((h) => !found.includes(h));
  if (missing.length) return [`${file}: no heading ${missing.map((h) => `"## ${h}"`).join(", ")}`];
  const order = found.filter((h) => wanted.includes(h));
  return order.join("\n") === wanted.join("\n") ? [] : [`${file}: the headings should come in this order, each once: ${wanted.join(" / ")}`];
}

/** Preview code in the page, and storage keys that another companion could use too. */
export function sourceProblems(file: string, text: string, folder: string): string[] {
  const problems: string[] = [];
  // "?art" in main.tsx may switch the player's own files on in the preview; which screen shows is up to the fixture
  const art = file === "src/main.tsx" && text.includes('has("art")');
  if ((/\blocation\.search\b/.test(text) && !art) || /\.get\("fixture"\)/.test(text))
    problems.push(`${file}: preview code in the page. Open a tab from the fixture instead, with a line {"tap": "Map"}`);
  const first =
    /\b(?:localStorage\.(?:getItem|setItem|removeItem)|readStored(?:<[^(]*>)?|writeStored|createSettings(?:<[^(]*>)?|useSwitch|useRemembered)\(\s*(?:(["'`])(.*?)\1|([A-Za-z_]\w*))/g;
  const seen = new Set<string>();
  for (const [, , literal, variable] of text.matchAll(first)) {
    const key = literal ?? new RegExp(`\\bconst ${variable}(?:: string)? = (["'\`])(.*?)\\1`).exec(text)?.[2];
    if (key === undefined || key.startsWith(`${folder}.`) || seen.has(key)) continue; // a key from elsewhere is checked there
    seen.add(key);
    problems.push(`${file}: storage key "${key}" should start with "${folder}.", all companions may share one storage. Pass the old one as { was: "${key}" }`);
  }
  return problems;
}

async function repoProblems(repo: string, folder: string): Promise<string[]> {
  const problems: string[] = [];
  const readme = join(repo, "README.md");
  if (existsSync(readme) && !(await readFile(readme, "utf8")).includes(`mods/${folder}\``))
    problems.push(`the README of the repo has no row for \`mods/${folder}\``);
  const port = async (id: string) => {
    const file = join(repo, "mods", id, "companion.json");
    if (!existsSync(file)) return undefined;
    const { link } = JSON.parse(await readFile(file, "utf8")) as { link?: { listen?: string; connect?: string } };
    return (link?.listen ?? link?.connect)?.split(":").pop();
  };
  const own = await port(folder);
  for (const other of await readdir(join(repo, "mods")))
    if (own !== undefined && other !== folder && (await port(other)) === own) problems.push(`companion.json: port ${own} is also that of mods/${other}`);
  return problems;
}
