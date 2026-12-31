/**
 * Pictures of the screens as the Thor shows them, several at once: bun scripts/render.ts <output folder> [part of the name]
 * With ?art the page reads the game's pictures from game-files/ (git-ignored). Pictures with the game's art are never committed.
 */
import { mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "../../../packages/cli/src/build.ts";
import { serve } from "../../../packages/cli/src/serve.ts";

const dir = join(import.meta.dir, "..");
const [out = join(dir, "dist/renders"), only = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
await build(dir);
const server = serve(dir, 0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_109 ?? join(homedir(), "Work/personal/toolchains/chromium-109/chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
});
const queue = readdirSync(join(dir, "fixtures"))
  .filter((f) => f.endsWith(".jsonl") && f.includes(only))
  .flatMap((f) => [
    { name: f.slice(0, -6), suffix: "", width: 538, height: 468 },
    { name: f.slice(0, -6), suffix: "-portrait", width: 405, height: 538 },
  ]);
async function work() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { name, suffix, width, height } = job;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1240 / 538 });
    page.on("console", (m) => /error|warning/.test(m.type()) && console.log(`${name}: ${m.text()}`));
    page.on("pageerror", (e) => console.log(`${name}: ${e.message}`));
    await page.goto(`${server.url}page/index.html?fixture=${name}&speed=0&noreload&art`);
    await page.waitForFunction("window.__replayed === true", undefined, { timeout: 20_000 });
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `${name}${suffix}.png`) });
    await page.close();
  }
}
await Promise.all([work(), work(), work()]);
await browser.close();
server.stop(true);
