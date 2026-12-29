import { chromium } from "playwright-core";
import { expect, test } from "vitest";
import { chromiumPath } from "./chromium.ts";
import { FIND_OVERLAPS } from "./overlaps.ts";

const picture = `<i data-icon style="position:absolute;left:0;top:0;width:40px;height:40px"></i>`;
const list = (inside: string) =>
  `<div style="height:200px;overflow-y:auto"><div style="height:400px"></div><div style="position:relative;height:40px">${inside}</div></div>`;

const executablePath = chromiumPath();
if (!executablePath) console.warn("Chromium 109 is not installed: the overlap check is NOT tested in this run");

test.skipIf(!executablePath)("overlaps inside a list count below the fold, but not against what is beside the list", { timeout: 30_000 }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage({ viewport: { width: 538, height: 405 } });
    const found = async (html: string) => {
      await page.setContent(`<body style="margin:0">${html}</body>`);
      return page.evaluate(FIND_OVERLAPS);
    };
    const both = ['a picture and "under it" overlap'];
    expect(await found(`${picture}<span>under it</span>`)).toEqual(both);
    expect(await found(list(`${picture}<span>under it</span>`))).toEqual(both);
    expect(await found(`${list(picture)}<p style="position:absolute;top:385px;margin:0">a tab</p>`)).toEqual([]);
  } finally {
    await browser.close();
  }
});
