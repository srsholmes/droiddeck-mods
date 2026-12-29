import { join } from "node:path";
import { chromium } from "playwright-core";
import { build } from "./build.ts";
import { chromiumPath } from "./chromium.ts";
import { fixtureNames, variants } from "./fixtures.ts";
import { loading } from "./loading.ts";
import { FIND_OVERLAPS } from "./overlaps.ts";
import { serve } from "./serve.ts";

/** The Thor's bottom panel under DroidDeck's bar, in CSS px (1240x932 real pixels), and a portrait box. */
const SIZES = { thor: { width: 538, height: 405 }, portrait: { width: 405, height: 538 } };
const DENSITY = 1240 / 538;

/** Elements whose content is cut off by hidden overflow. Scrolling lists are fine; mark deliberate crops with data-clip. */
const FIND_CLIPPED = `[...document.querySelectorAll("*")].filter((el) => {
  const css = getComputedStyle(el), root = el === document.documentElement;
  const cutX = (root || css.overflowX === "hidden" || css.overflowX === "clip") && el.scrollWidth > el.clientWidth + 1;
  const cutY = (root || css.overflowY === "hidden" || css.overflowY === "clip") && el.scrollHeight > el.clientHeight + 1;
  return (cutX || cutY) && el.clientWidth > 0 && css.textOverflow !== "ellipsis" && !el.closest("[data-clip]");
}).map((el) => "<" + el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.getAttribute("class") ? "." + el.getAttribute("class").trim().replace(/ +/g, ".") : "") + ">")`;

/** Opens every fixture in Chromium 109, writes dist/shots/*.png, returns the problems seen. */
export async function shots(dir: string): Promise<string[]> {
  const executablePath = chromiumPath();
  if (!executablePath) return ["Chromium 109 not found: run scripts/get-chromium-109.sh in the kit, or set CHROMIUM_109"];
  await build(dir);
  const server = serve(dir, 0);
  const browser = await chromium.launch({ executablePath });
  const problems: string[] = [];
  try {
    if (!browser.version().startsWith("109.")) problems.push(`browser is ${browser.version()}, need 109`);
    const asInstalled = ["__waiting", ...(await fixtureNames(dir))].map((name) => ({ name, shot: name, store: {} as Record<string, unknown> }));
    const chosen = (await variants(dir)).variants.flatMap((v) => v.fixtures.map((name) => ({ name, shot: `${name}--${v.name}`, store: v.store })));
    for (const { name, shot, store } of [...asInstalled, ...chosen]) {
      for (const [label, viewport] of Object.entries(SIZES)) {
        const where = `${shot} (${label})`;
        const page = await browser.newPage({ viewport, deviceScaleFactor: DENSITY });
        page.on("pageerror", (e) => problems.push(`${where}: ${e.message}`));
        page.on("console", (m) => m.type() === "error" && problems.push(`${where}: ${m.text()}`));
        await page.addInitScript((kept) => {
          for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, JSON.stringify(value));
        }, store);
        const loaded = loading(page);
        await page.goto(`${server.url}page/index.html?fixture=${name}&speed=0&noreload`);
        await page.waitForFunction("window.__replayed === true", undefined, { timeout: 10_000 });
        for (const path of await loaded()) problems.push(`${where}: ${path} is still loading after 10 s`);
        await page.evaluate("Promise.all([...document.images].map((i) => i.decode().catch(() => {})))");
        await page.evaluate("document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))))");
        for (const clipped of (await page.evaluate(FIND_CLIPPED)) as string[]) problems.push(`${where}: content is cut off in ${clipped}`);
        for (const overlap of (await page.evaluate(FIND_OVERLAPS)) as string[]) problems.push(`${where}: ${overlap}`);
        if (!(await page.evaluate("document.body.innerText.trim().length"))) problems.push(`${where}: blank page`);
        await page.screenshot({ path: join(dir, "dist/shots", `${shot}-${label}.png`) });
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.stop(true);
  }
  return problems;
}
