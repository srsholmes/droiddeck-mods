import { cp, mkdir, readdir, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { tailwind } from "./css.ts";

/** Builds <dir>/dist/package: exactly what goes into the .ddcompanion file. */
export async function build(dir: string, opts: { minify?: boolean } = {}): Promise<string> {
  const out = join(dir, "dist/package");
  await rm(out, { recursive: true, force: true });
  await mkdir(join(out, "page"), { recursive: true });
  const result = await Bun.build({
    entrypoints: [join(dir, "src/main.tsx")],
    outdir: join(out, "page"),
    target: "browser",
    naming: { entry: "main.[ext]", asset: "assets/[name]-[hash].[ext]" },
    publicPath: "./",
    plugins: [tailwind(dir)],
    minify: opts.minify ?? true,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    metafile: true,
    throw: false,
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  await cp(join(dir, "src/index.html"), join(out, "page/index.html"));
  if (existsSync(join(dir, "public"))) await cp(join(dir, "public"), join(out, "page"), { recursive: true });
  for (const name of ["companion.json", "game", "licenses", "LICENSE", "NOTICES.md"]) {
    if (existsSync(join(dir, name))) await cp(join(dir, name), join(out, name), { recursive: true });
  }
  const bundled = Object.values(result.metafile!.outputs)
    .flatMap((o) => Object.entries(o.inputs))
    .filter(([, input]) => input.bytesInOutput > 0)
    .map(([file]) => resolve(file));
  await mkdir(join(out, "licenses"), { recursive: true });
  await Bun.write(join(out, "licenses/page-libraries.txt"), await licences(bundled));
  return out;
}

/**
 * The licence texts of everything of others' inside the page, from the list of files the bundler put into it: the libraries
 * from npm, and others' work in our shared packages (packages/<name>/licenses/). Throws when a library has none.
 */
export async function licences(files: readonly string[]): Promise<string> {
  const folders = new Set<string>();
  for (const file of files) {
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
