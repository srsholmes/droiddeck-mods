/**
 * Pictures of every screen, also those that need a tap: bun scripts/render.ts <output folder> [part of the name]
 * Uses the game's art when game-files/ori-bf-companion/ has it (see README), and besides fixtures/ also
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
/** The page's own height on the Thor, or the whole panel's with HEIGHT=468. */
const HEIGHT = Number(process.env.HEIGHT ?? 405);
mkdirSync(out, { recursive: true });

const [SKILLS, ORI] = ["nav button:nth-child(2)", "nav button:nth-child(3)"];
const HINTS_ON = [ORI, 'button:has-text("Setup")', "[role=switch]", "nav button:nth-child(1)"];
/** What to press in the fixtures with the game's own rooms, besides showing each as it is. */
const TAPS: [string, string[]][] = [
  ["-light", ['[aria-label^="Spirit light"]']],
  ["-light-all", [...HINTS_ON, '[aria-label^="Spirit light"]', "text=Show the rest"]],
  ["-keys-all", [...HINTS_ON, '[aria-label^="Keystones"]', "text=Show the rest"]],
  ["-skills", [SKILLS]],
  ["-skill", [SKILLS, ".branch:nth-of-type(2) button:nth-of-type(8)"]],
  ["-ori", [ORI]],
  ["-move", [ORI, ".medal[aria-label]:nth-child(2)"]],
];
const folders = [join(dir, "fixtures"), join(dir, "game-files/fixtures")].filter(existsSync);
const jobs = folders.flatMap((folder) =>
  readdirSync(folder)
    .filter((f) => f.endsWith(".jsonl"))
    .flatMap((f) => {
      const name = f.slice(0, -6);
      const taps = name.startsWith("real-") ? TAPS : [];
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
    { ...j, suffix: "", width: 538, height: HEIGHT },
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
