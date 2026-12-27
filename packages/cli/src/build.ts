import { cp, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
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
  for (const name of ["companion.json", "game", "licenses", "LICENSE"]) {
    if (existsSync(join(dir, name))) await cp(join(dir, name), join(out, name), { recursive: true });
  }
  return out;
}
