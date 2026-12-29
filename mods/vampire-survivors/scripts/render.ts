/**
 * Pictures of every situation with your own copy of the game's files, which the normal check does not have.
 *   bun scripts/render.ts <output folder> [part of the name]
 * Needs game-files/ (see README). The pictures contain the game's art: never commit them.
 */
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "../../../packages/cli/src/build.ts";
import { fixtureNames } from "../../../packages/cli/src/fixtures.ts";
import { serve } from "../../../packages/cli/src/serve.ts";

const dir = join(import.meta.dir, "..");
const [out = join(dir, "dist/art"), only = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

/** Extra pictures that need a tap: fixture, name, what to tap. */
const TAPS = [
  ["run-ready", "ahead", "nav button:nth-child(2)"],
  ["run-chest-now", "ahead-chest-now", "nav button:nth-child(2)"],
  ["run-ready", "run-ready-revealed", "li button"],
] as const;

await build(dir);
const server = serve(dir, 0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_109 ?? join(homedir(), "Work/personal/toolchains/chromium-109/chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
});
const jobs = [...(await fixtureNames(dir)).map((f) => [f, f, ""] as const), ...TAPS].filter(([, name]) => name.includes(only));
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [fixture, name, tap] = job;
      for (const [suffix, width, height] of [
        ["", 538, 1080 / (1240 / 538)],
        ["-portrait", 405, 538],
      ] as const) {
        const page = await browser.newPage({ viewport: { width, height: Math.ceil(height) }, deviceScaleFactor: 1240 / 538 });
        page.on("console", (m) => /error|warning/.test(m.type()) && console.log(`${name}: ${m.text()}`));
        page.on("pageerror", (e) => console.log(`${name}: ${e.message}`));
        // The game part names its build; only then does the page look for the game's files.
        await page.route("**/dev/fixture/*", async (route) => {
          const answer = await route.fetch();
          await route.fulfill({ response: answer, body: (await answer.text()).replace('"mod":"0.1.0"', '"mod":"0.1.0","stamp":"6b250199"') });
        });
        await page.goto(`${server.url}page/index.html?fixture=${fixture}&speed=0&noreload`);
        await page.waitForFunction(
          "window.__replayed === true && document.fonts.check('16px Game') && [...document.fonts].some((f) => f.family === 'Game')",
          undefined,
          { timeout: 20_000 },
        );
        if (tap) await page.locator(tap).first().click();
        await page.waitForTimeout(200);
        await page.screenshot({ path: join(out, `${name}${suffix}.png`) });
        await page.close();
      }
    }
  }),
);
await browser.close();
server.stop(true);
