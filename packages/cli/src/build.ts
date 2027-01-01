import { cp, mkdir, readdir, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import type { BunPlugin } from "bun";
import { noStyles, tailwind } from "./css.ts";

/** Builds <dir>/dist/package: exactly what goes into the .ddcompanion file. */
export async function build(dir: string, opts: { minify?: boolean } = {}): Promise<string> {
  const out = join(dir, "dist/package");
  await rm(out, { recursive: true, force: true });
  await mkdir(join(out, "page"), { recursive: true });
  const minify = opts.minify ?? true;
  const styled = ownCode(await bundle(dir, { minify, plugins: [noStyles] }));
  const bundled = await bundle(dir, { minify, plugins: [tailwind(dir, [join(dir, "src/index.html"), ...styled])], outdir: join(out, "page") });
  await cp(join(dir, "src/index.html"), join(out, "page/index.html"));
  if (existsSync(join(dir, "public"))) await cp(join(dir, "public"), join(out, "page"), { recursive: true });
  for (const name of ["companion.json", "game", "licenses", "LICENSE", "NOTICES.md"]) {
    if (existsSync(join(dir, name))) await cp(join(dir, name), join(out, name), { recursive: true });
  }
  await mkdir(join(out, "licenses"), { recursive: true });
  await Bun.write(join(out, "licenses/page-libraries.txt"), await licences(bundled));
  return out;
}

/** Bundles the page, and returns the files that are in it. Without an outdir nothing is written. */
async function bundle(dir: string, opts: { minify: boolean; plugins: BunPlugin[]; outdir?: string }): Promise<string[]> {
  const result = await Bun.build({
    ...opts,
    entrypoints: [join(dir, "src/main.tsx")],
    target: "browser",
    naming: { entry: "main.[ext]", asset: "assets/[name]-[hash].[ext]" },
    publicPath: "./",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    metafile: true,
    throw: false,
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  return Object.values(result.metafile!.outputs)
    .flatMap((o) => Object.entries(o.inputs))
    .filter(([, input]) => input.bytesInOutput > 0)
    .map(([file]) => resolve(file));
}

/** A path with "/" on every system, for the patterns below: Windows' own paths have "\\", which none of them match. */
const slashed = (path: string) => path.replaceAll(sep, "/");

/** Of a page's files, the ones that can hold class names: the mod's own code and the shared packages, not the libraries. */
const ownCode = (files: readonly string[]) => files.filter((file) => /\.tsx?$/.test(file) && !slashed(file).includes("/node_modules/"));

/**
 * The licence texts of everything of others' inside the page, from the list of files the bundler put into it: the libraries
 * from npm, and others' work in our shared packages (packages/<name>/licenses/). Throws when a library has none.
 */
export async function licences(files: readonly string[]): Promise<string> {
  const folders = new Set<string>();
  for (const file of files.map(slashed)) {
    const library = /^.*\/node_modules\/(?:@[^/]+\/)?[^/]+(?=\/)/.exec(file) ?? /^.*\/packages\/[^/]+(?=\/)/.exec(file);
    if (library) folders.add(library[0]);
  }
  const texts: string[] = [];
  const add = async (title: string, file: string) => void texts.push(`${title}\n\n${(await readFile(file, "utf8")).trim()}\n`);
  for (const folder of [...folders].sort()) {
    if (folder.includes("/node_modules/")) {
      const { name, version } = JSON.parse(await readFile(join(folder, "package.json"), "utf8"));
      const licence = (await readdir(folder)).find((n) => /^licen[cs]e(\.(md|txt))?$/i.test(n));
      if (!licence) throw new Error(`${name} has no licence file`);
      await add(`${name} ${version}`, join(folder, licence));
    } else if (existsSync(join(folder, "licenses")))
      for (const file of (await readdir(join(folder, "licenses"))).sort()) await add(file.replace(/\.txt$/, ""), join(folder, "licenses", file));
  }
  return texts.join("\n----\n\n");
}
