import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { BunPlugin } from "bun";
import postcss from "postcss";
import tailwindcss, { type Config } from "tailwindcss";
import preset from "@mods/ui/tailwind-preset";

const UI = resolve(import.meta.dir, "../../ui/src");
const BASE_IMPORT = /@import\s+["']@mods\/ui\/base\.css["'];?/;

/** Runs a mod's main.css through Tailwind 3 (Tailwind 4 needs a newer Chromium than the Thor's 109). */
export function tailwind(dir: string): BunPlugin {
  return {
    name: "tailwind",
    setup(build) {
      build.onLoad({ filter: /main\.css$/ }, async ({ path }) => {
        const own = join(dir, "tailwind.config.ts");
        const extra: Partial<Config> = existsSync(own) ? (await import(own)).default : {};
        const base = await Bun.file(join(UI, "base.css")).text();
        const source = (await Bun.file(path).text()).replace(BASE_IMPORT, () => base);
        // Shared code used by several mods (packages/*) may hold class names too.
        const content = [join(dir, "src/**/*.{ts,tsx,html}"), join(UI, "../../*/src/**/*.tsx")];
        const result = await postcss([tailwindcss({ ...extra, presets: [preset, ...(extra.presets ?? [])], content })]).process(source, { from: path });
        return { contents: result.css, loader: "css" };
      });
    },
  };
}
