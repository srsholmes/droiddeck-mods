import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "./build.ts";
import { fixtureNames } from "./fixtures.ts";
import { serve } from "./serve.ts";

/** The Thor's bottom panel in DroidDeck, in CSS px, and a portrait box. */
const SIZES = { thor: { width: 538, height: 405 }, portrait: { width: 405, height: 538 } };

/** Chromium 109, the version on the Thor. scripts/get-chromium-109.sh installs it. */
const CHROMIUM_109 = [process.env.CHROMIUM_109 ?? "", join(homedir(), "Work/personal/toolchains/chromium-109/chrome-mac/Chromium.app/Contents/MacOS/Chromium")];

/** Elements whose content is cut off by hidden overflow. Scrolling lists are fine; mark deliberate crops with data-clip. */
const FIND_CLIPPED = `[...document.querySelectorAll("*")].filter((el) => {
  const css = getComputedStyle(el), root = el === document.documentElement;
  const cutX = (root || css.overflowX === "hidden" || css.overflowX === "clip") && el.scrollWidth > el.clientWidth + 1;
  const cutY = (root || css.overflowY === "hidden" || css.overflowY === "clip") && el.scrollHeight > el.clientHeight + 1;
  return (cutX || cutY) && el.clientWidth > 0 && css.textOverflow !== "ellipsis" && !el.closest("[data-clip]");
}).map((el) => "<" + el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.getAttribute("class") ? "." + el.getAttribute("class").trim().replace(/ +/g, ".") : "") + ">")`;

/** Opens every fixture in Chromium 109, writes dist/shots/*.png, returns the problems seen. */
export async function shots(dir: string): Promise<string[]> {
  const executablePath = CHROMIUM_109.find((p) => p && existsSync(p));
  if (!executablePath) return ["Chromium 109 not found: run scripts/get-chromium-109.sh in the kit, or set CHROMIUM_109"];
  await build(dir);
  const server = serve(dir, 0);
  const browser = await chromium.launch({ executablePath });
  const problems: string[] = [];
  try {
    if (!browser.version().startsWith("109.")) problems.push(`browser is ${browser.version()}, need 109`);
    for (const name of ["__waiting", ...(await fixtureNames(dir))]) {
      for (const [label, viewport] of Object.entries(SIZES)) {
        const where = `${name} (${label})`;
        const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
        page.on("pageerror", (e) => problems.push(`${where}: ${e.message}`));
        page.on("console", (m) => m.type() === "error" && problems.push(`${where}: ${m.text()}`));
        await page.goto(`${server.url}page/index.html?fixture=${name}&speed=0&noreload`);
        await page.waitForFunction("window.__replayed === true", undefined, { timeout: 10_000 });
        await page.evaluate("document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))))");
        for (const clipped of (await page.evaluate(FIND_CLIPPED)) as string[]) problems.push(`${where}: content is cut off in ${clipped}`);
        if (!(await page.evaluate("document.body.innerText.trim().length"))) problems.push(`${where}: blank page`);
        await page.screenshot({ path: join(dir, "dist/shots", `${name}-${label}.png`) });
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.stop(true);
  }
  return problems;
}
