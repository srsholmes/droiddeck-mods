import { watch } from "node:fs";
import { join } from "node:path";
import { build } from "./build.ts";
import { fixtureNames } from "./fixtures.ts";
import { serve } from "./serve.ts";

export async function dev(dir: string) {
  await build(dir, { minify: false });
  let reload = () => {};
  const server = serve(dir, Number(process.env.PORT ?? 8765), (fn) => (reload = fn));
  let timer: Timer | undefined;
  const rebuild = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        await build(dir, { minify: false });
        reload();
      } catch (e) {
        console.error(String(e));
      }
    }, 80);
  };
  for (const folder of [join(dir, "src"), join(dir, "fixtures"), join(import.meta.dir, "../../ui/src")]) watch(folder, { recursive: true }, rebuild);
  console.log("Open one of these at 538x405:");
  for (const name of ["__waiting", ...(await fixtureNames(dir))]) console.log(`  ${server.url}page/index.html?fixture=${name}`);
}
