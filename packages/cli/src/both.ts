import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { chromium } from "playwright-core";
import { BOTH } from "./readme.ts";
import { chromiumPath } from "./chromium.ts";

/** The Thor's top screen is 1920 wide, its bottom one 1240: next to each other the lower picture is this much narrower. */
const WIDTH = 1240;
const BOTTOM = Math.round((WIDTH * 1240) / 1920);
/** DroidDeck's own bar above the page, as a share of the bottom screenshot's height. */
const BAR = 0.137;

/** Puts a screenshot of each screen, taken at the same moment, into one picture: the game above, the companion below. */
export async function both(top: string, bottom: string, mod: string): Promise<string> {
  const picture = async (file: string) => `data:image/png;base64,${(await readFile(file)).toString("base64")}`;
  const browser = await chromium.launch({ executablePath: chromiumPath() });
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: 1300 } });
    await page.setContent(`<style>
      body { margin: 0; width: ${WIDTH}px; background: #0b0b0d } img { display: block; width: 100% }
      div { width: ${BOTTOM}px; margin: 16px auto 0; overflow: hidden }
    </style><main><img src="${await picture(top)}"><div><img src="${await picture(bottom)}"></div></main>`);
    await page.evaluate(`(async () => {
      for (const img of document.images) await img.decode();
      const [, lower] = document.images, bar = Math.round(lower.height * ${BAR});
      lower.style.marginTop = -bar + "px";
    })()`);
    const out = join(mod, BOTH);
    await mkdir(dirname(out), { recursive: true });
    await page.locator("main").screenshot({ path: out, type: "jpeg", quality: 86 });
    return out;
  } finally {
    await browser.close();
  }
}
