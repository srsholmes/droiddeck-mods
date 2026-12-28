/**
 * Pictures of every situation once its files are loaded, with the taps the fixtures can't make.
 *   bun scripts/render.ts --stand-in              part of the check: the made-up files of scripts/stand-in.ts, into dist/shots
 *   bun scripts/render.ts <output folder> [name part]   your own copy of the game's files, see README. Never commit those pictures.
 * Fails when a page reports an error or cuts something off.
 */
import { mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "../../../packages/cli/src/build.ts";
import { fixtureNames } from "../../../packages/cli/src/fixtures.ts";
import { serve } from "../../../packages/cli/src/serve.ts";

const dir = join(import.meta.dir, "..");
const standIn = process.argv.includes("--stand-in");
const [out = join(dir, standIn ? "dist/shots" : "dist/art"), only = ""] = process.argv.slice(2).filter((a) => a !== "--stand-in");
mkdirSync(out, { recursive: true });

/** The real files; the made-up ones lie beside them and end in "standin". */
const aa: Record<string, string> = {};
for (const file of readdirSync(join(dir, "game-files/FINAL FANTASY VI_Data/StreamingAssets/aa/StandaloneWindows64"))) {
  const m = /^(.+)_assets_all_([0-9a-f]+)\.bundle$/.exec(file);
  if (m) aa[m[1]!] = m[2]!;
}

let bad = 0;
const problem = (text: string) => {
  bad++;
  console.error(text);
};
/** The same question the check asks, but after everything has loaded. */
const CUT_OFF = `[...document.querySelectorAll("*")].filter((el) => {
  const css = getComputedStyle(el), root = el === document.documentElement;
  const cutX = (root || /hidden|clip/.test(css.overflowX)) && el.scrollWidth > el.clientWidth + 1;
  const cutY = (root || /hidden|clip/.test(css.overflowY)) && el.scrollHeight > el.clientHeight + 1;
  return (cutX || cutY) && el.clientWidth > 0 && css.textOverflow !== "ellipsis" && !el.closest("[data-clip]");
}).map((el) => el.outerHTML.slice(0, 120))`;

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
        ["-thor", 538, Number(process.env.HEIGHT ?? 405)],
        ["-portrait", 405, 538],
      ] as const) {
        const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1240 / 538 });
        page.on("console", (m) => m.type() === "error" && problem(`${name}: ${m.text()}`));
        page.on("pageerror", (e) => problem(`${name}: ${e.message}`));
        if (!standIn)
          await page.route("**/dev/fixture/*", async (route) => {
            const answer = await route.fetch();
            await route.fulfill({ response: answer, body: (await answer.text()).replace(/"aa":\{[^}]+\}/, `"aa":${JSON.stringify(aa)}`) });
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
        for (const cut of (await page.evaluate(CUT_OFF)) as string[]) problem(`${name}${suffix}: cut off: ${cut}`);
        await page.screenshot({ path: join(out, `${name}${suffix}.png`) });
        await page.close();
      }
    }
  }),
);
await browser.close();
server.stop(true);
if (bad) process.exit(1);
