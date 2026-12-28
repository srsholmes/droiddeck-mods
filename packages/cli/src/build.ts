import { cp, mkdir, rm } from "node:fs/promises";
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
  await Bun.write(join(out, "licenses/page-libraries.txt"), await libraryLicences());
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
