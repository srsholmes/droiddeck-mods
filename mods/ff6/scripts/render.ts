/**
 * Pictures of every situation with your own copy of the game's files, which the normal check does not have.
 *   bun scripts/render.ts <output folder> [name part]
 * Needs game-files/ (see README). The pictures contain the game's art: never commit them.
 */
import { mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "../../../packages/cli/src/build.ts";
import { fixtureNames } from "../../../packages/cli/src/fixtures.ts";
import { serve } from "../../../packages/cli/src/serve.ts";

const dir = join(import.meta.dir, "..");
const [out = join(dir, "dist/art"), only = ""] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const aa: Record<string, string> = {};
for (const file of readdirSync(join(dir, "game-files/FINAL FANTASY VI_Data/StreamingAssets/aa/StandaloneWindows64"))) {
  const m = /^(.+)_assets_all_([0-9a-f]+)\.bundle$/.exec(file);
  if (m) aa[m[1]!] = m[2]!;
}

/** Extra pictures that need a tap: fixture, name, what to tap. */
const TAPS = [
  ["map-closing-soon", "map-whole-room", 'button[aria-label="Show the whole room"]'],
  ["map-closing-soon", "magic", "nav button:nth-child(2)"],
  ["nobody-has-an-esper", "magic-no-espers", "nav button:nth-child(2)"],
  ["battle-boss-steal", "battle-boss-tip", "footer .window:first-child button, footer button.underline"],
] as const;

await build(dir);
const server = serve(dir, 0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_109 ?? join(homedir(), "Work/personal/toolchains/chromium-109/chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
});
const jobs = [...(await fixtureNames(dir)).map((f) => [f, f, ""] as const), ...TAPS].filter(([, name]) => name.includes(only));
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [fixture, name, tap] = job;
      for (const [suffix, width, height] of [
        ["", 538, Number(process.env.HEIGHT ?? 405)],
        ["-portrait", 405, 538],
      ] as const) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1240 / 538 });
        page.on("console", (m) => /error|warning/.test(m.type()) && console.log(`${name}: ${m.text()}`));
        page.on("pageerror", (e) => console.log(`${name}: ${e.message}`));
        await page.route("**/dev/fixture/*", async (route) => {
          const answer = await route.fetch();
          await route.fulfill({ response: answer, body: (await answer.text()).replaceAll('"aa":{}', `"aa":${JSON.stringify(aa)}`) });
        });
        await page.goto(`${server.url}page/index.html?fixture=${fixture}&speed=0&noreload`);
        await page.waitForFunction("window.__replayed === true");
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(700);
        if (tap) {
          await page
            .locator(tap)
            .first()
            .click({ position: { x: 20, y: tap.includes("whole room") ? 200 : 20 } });
          await page.waitForTimeout(400);
        }
        await page.screenshot({ path: join(out, `${name}${suffix}.png`) });
        await page.close();
      }
    }
  }),
);
await browser.close();
server.stop(true);
