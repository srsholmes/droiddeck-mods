/**
 * Pictures of the screens as the Thor shows them, several at once: bun scripts/render.ts <output folder> [part of the name]
 * At the whole panel, 1240x1080.
 */
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "../../../packages/cli/src/build.ts";
import { chromiumPath } from "../../../packages/cli/src/chromium.ts";
import { serve } from "../../../packages/cli/src/serve.ts";

const dir = join(import.meta.dir, "..");
const [out = join(dir, "dist/renders"), only = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
await build(dir);
const server = serve(dir, 0);
const browser = await chromium.launch({
  executablePath: chromiumPath(),
});
type Variant = { store: Record<string, unknown>; fixtures: string[] };
const variants = Object.entries(JSON.parse(readFileSync(join(dir, "fixtures/variants.json"), "utf8")) as Record<string, Variant>);
const queue = [
  ...readdirSync(join(dir, "fixtures"))
    .filter((f) => f.endsWith(".jsonl"))
    .map((f) => ({ name: f.slice(0, -6), shot: f.slice(0, -6), store: {} })),
  ...variants.flatMap(([v, { store, fixtures }]) => fixtures.map((name) => ({ name, shot: `${name}--${v}`, store }))),
]
  .filter((x) => x.shot.includes(only))
  .flatMap((x) => [
    { ...x, suffix: "", width: 538, height: 468 },
    { ...x, suffix: "-portrait", width: 405, height: 538 },
  ]);
async function work() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { name, shot, store, suffix, width, height } = job;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1240 / 538 });
    await page.addInitScript((kept: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, JSON.stringify(value));
    }, store);
    page.on("console", (m) => /error|warning/.test(m.type()) && console.log(`${shot}: ${m.text()}`));
    page.on("pageerror", (e) => console.log(`${shot}: ${e.message}`));
    await page.goto(`${server.url}page/index.html?fixture=${name}&speed=0&noreload`);
    await page.waitForFunction("window.__replayed === true", undefined, { timeout: 20_000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `${shot}${suffix}.png`) });
    await page.close();
  }
}
await Promise.all([1, 2, 3, 4, 5, 6].map(work));
await browser.close();
server.stop(true);
