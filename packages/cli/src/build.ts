import { cp, mkdir, readdir, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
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
    throw: false,
  });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
  await cp(join(dir, "src/index.html"), join(out, "page/index.html"));
  if (existsSync(join(dir, "public"))) await cp(join(dir, "public"), join(out, "page"), { recursive: true });
  for (const name of ["companion.json", "game", "licenses", "LICENSE", "NOTICES.md"]) {
    if (existsSync(join(dir, name))) await cp(join(dir, name), join(out, name), { recursive: true });
  }
  await mkdir(join(out, "licenses"), { recursive: true });
  await Bun.write(join(out, "licenses/page-libraries.txt"), [await libraryLicences(), ...(await sharedLicences(dir))].join("\n----\n\n"));
  return out;
}

/** The page bundles these, and their licence asks for its text to come along. */
async function libraryLicences(): Promise<string> {
  const react = Bun.resolveSync("react-dom/package.json", import.meta.dir);
  const found = [
    Bun.resolveSync("react/package.json", import.meta.dir),
    react,
    Bun.resolveSync("scheduler/package.json", dirname(react)),
    Bun.resolveSync("valibot/package.json", join(import.meta.dir, "../../kit")),
  ];
  const texts = found.map(async (file) => {
    const { name, version } = await Bun.file(file).json();
    const licence = ["LICENSE", "LICENSE.md"].map((n) => join(dirname(file), n)).find((f) => existsSync(f));
    if (!licence) throw new Error(`${name} has no licence file`);
    return `${name} ${version}\n\n${(await Bun.file(licence).text()).trim()}\n`;
  });
  return (await Promise.all(texts)).join("\n----\n\n");
}

/** Licence texts of others' work inside the shared packages this mod uses (packages/<name>/licenses/), directly or through one another. */
export async function sharedLicences(dir: string, packages = join(import.meta.dirname, "../..")): Promise<string[]> {
  const read = async (folder: string) => JSON.parse(await readFile(join(folder, "package.json"), "utf8")) as { name: string; dependencies?: object };
  const folders = (await readdir(packages)).map((name) => join(packages, name)).filter((f) => existsSync(join(f, "package.json")));
  const byName = new Map(await Promise.all(folders.map(async (f) => [(await read(f)).name, f] as const)));
  const used = new Set<string>();
  const follow = async (folder: string) => {
    for (const name of Object.keys((await read(folder)).dependencies ?? {})) {
      const next = byName.get(name);
      if (!next || used.has(next)) continue;
      used.add(next);
      await follow(next);
    }
  };
  await follow(dir);
  const texts: string[] = [];
  for (const folder of [...used].map((f) => join(f, "licenses")).filter((f) => existsSync(f)))
    for (const file of (await readdir(folder)).sort()) texts.push(`${file.replace(/\.txt$/, "")}\n\n${(await readFile(join(folder, file), "utf8")).trim()}\n`);
  return texts;
}
