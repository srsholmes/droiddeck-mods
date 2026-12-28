/**
 * Pictures of every screen, also those that need a tap: bun scripts/render.ts <output folder> [part of the name]
 * Uses the game's art when game-files/ori-wotw-companion/ has it (see README), and besides fixtures/ also
 * game-files/fixtures/, a git-ignored place for recordings with the game's real rooms.
 * Pictures with the game's art are never committed.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "../../../packages/cli/src/build.ts";
import { serve } from "../../../packages/cli/src/serve.ts";

const dir = join(import.meta.dir, "..");
const [out = join(dir, "dist/renders"), only = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const ORI = "nav button:nth-child(2)";
const QUESTS = "nav button:nth-child(3)";
/** What to press in which fixture, besides showing each as it is. */
const TAPS: Record<string, [string, string[]][]> = {
  "map-without-pictures": [
    ["-ore", ['[aria-label^="Ore"]']],
    ["-ori", [ORI]],
    ["-quests", [QUESTS]],
  ],
  "map-hints-on": [
    ["-ore", ['[aria-label^="Ore"]']],
    ["-ore-all", ['[aria-label^="Ore"]', "text=Show the rest"]],
  ],
  "ori-empty": [
    ["-ori", [ORI]],
    ["-quests", [QUESTS]],
  ],
  "ori-eight-slots": [["-shard", [ORI, '[aria-label="Resilience"]']]],
  "map-unknown-version": [["-setup", [ORI, "button:has-text('Setup')"]]],
  "start-2-title-screen": [["-setup", ["text=Setup"]]],
};
const folders = [join(dir, "fixtures"), join(dir, "game-files/fixtures")].filter(existsSync);
const jobs = folders.flatMap((folder) =>
  readdirSync(folder)
    .filter((f) => f.endsWith(".jsonl"))
    .flatMap((f) => {
      const name = f.slice(0, -6);
      const taps = TAPS[name] ?? (/marsh|glades/.test(name) ? TAPS["map-without-pictures"]! : []);
      return [["", []] as [string, string[]], ...taps].map(([suffix, presses]) => ({
        name: name + suffix,
        body: readFileSync(join(folder, f), "utf8"),
        presses,
      }));
    }),
);

await build(dir);
const server = serve(dir, 0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_109 ?? join(homedir(), "Work/personal/toolchains/chromium-109/chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
});
const queue = jobs
  .filter((j) => j.name.includes(only))
  .flatMap((j) => [
    { ...j, suffix: "", width: 538, height: 468 },
    { ...j, suffix: "-portrait", width: 405, height: 538 },
  ]);
async function work() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const { name, body, presses, suffix, width, height } = job;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1240 / 538 });
    page.on("console", (m) => /error|warning/.test(m.type()) && console.log(`${name}: ${m.text()}`));
    page.on("pageerror", (e) => console.log(`${name}: ${e.message}`));
    await page.route("**/dev/fixture/*", (route) => route.fulfill({ body }));
    await page.goto(`${server.url}page/index.html?fixture=render&speed=0&noreload`);
    await page.waitForFunction("window.__replayed === true", undefined, { timeout: 20_000 });
    await page.waitForTimeout(body.includes('"art":true') ? 3500 : 200);
    for (const press of presses) {
      await page
        .locator(press)
        .first()
        .click({ timeout: 3000 })
        .catch((e: Error) => console.log(`${name}: ${e.message.split("\n")[0]}`));
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(900); // the view glides
    await page.screenshot({ path: join(out, `${name}${suffix}.png`) });
    await page.close();
  }
}
await Promise.all([work(), work(), work()]);
await browser.close();
server.stop(true);
