/**
 * Pictures of every situation with your own copy of the game's files, which the normal check does not have.
 *   bun scripts/render.ts <output folder> [name part]
 * Needs game-files/ (scripts/game-files.sh makes it). The pictures contain the game's art: never commit them.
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
  ["place-chests-left", "party", "nav button:nth-child(3)"],
  ["late-side-stories", "party-late", "nav button:nth-child(3)"],
  ["party-robo-ayla-magus", "party-robo-ayla-magus", "nav button:nth-child(3)"],
  ["long-names-two-heroes", "party-two-long-names", "nav button:nth-child(3)"],
  ["names-missing-art-failed", "party-no-art", "nav button:nth-child(3)"],
  ["place-chests-left", "place-where-next", "main button"],
  ["place-chests-left", "setup", "nav button:nth-child(4)"],
  ["stopped", "setup-stopped", "nav button:nth-child(4)"],
  ["place-chests-left", "no-battle", "nav button:nth-child(1)"],
  ["battle-two-halves", "battle-second-half", ".foe:nth-child(1)"],
] as const;

const READY = JSON.stringify(["core", "figures", "paintings", ...Array.from({ length: 6 }, (_, i) => `monsters${i}`)]);

await build(dir);
const server = serve(dir, 0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_109 ?? join(homedir(), "Work/personal/toolchains/chromium-109/chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
});
const jobs = [...(await fixtureNames(dir)).map((f) => [f, f, ""] as const), ...TAPS].filter(([, name]) => name.includes(only));
const height = Number(process.env.HEIGHT ?? 405);
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [fixture, name, tap] = job;
      for (const [suffix, w, h] of [["", 538, height] as const, ...(process.env.PORTRAIT === "0" ? [] : [["-portrait", 405, 538] as const])]) {
        const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1240 / 538 });
        page.on("console", (m) => /error|warning/.test(m.type()) && console.log(`${name}: ${m.text()}`));
        page.on("pageerror", (e) => console.log(`${name}: ${e.message}`));
        /* the fixtures say "copying", since the check has no pictures; here they are ready */
        await page.route(/\/dev\/fixture\//, async (route) => {
          const body = await (await route.fetch()).text();
          await route.fulfill({ body: body.replace('"state":"copying","ready":[]', `"state":"ready","ready":${READY}`) });
        });
        await page.goto(`${server.url}page/index.html?fixture=${fixture}&speed=0&noreload`);
        await page.waitForFunction("window.__replayed === true");
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(500);
        if (tap) {
          await page.locator(tap).first().click();
          await page.waitForTimeout(450);
        }
        await page.screenshot({ path: join(out, `${name}${suffix}.png`) });
        const cut = await page.evaluate(() =>
          [...document.querySelectorAll("p,h1,h2,span,b,button,li")]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && !e.closest("[data-clip],.scroll") && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -8 || r.top < -1);
            })
            .map((e) => e.textContent),
        );
        if (cut.length) console.log(`${name}${suffix}: cut off: ${cut.slice(0, 3).join(" | ")}`);
        await page.close();
      }
    }
  }),
);
await browser.close();
server.stop(true);
