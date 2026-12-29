import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { BACK, checkReadme } from "./readme.ts";

const BOTH = "![Both screens](docs/screenshots/both-screens.jpg)";
const INSTALL = "curl -fsSL https://github.com/me/mods/releases/latest/download/install.sh | sh -s -- my-game";

/** A mod with this README. Its link to the main page is added, except where a test is about that. */
function mod(readme?: string, back = BACK) {
  const dir = join(mkdtempSync(join(tmpdir(), "readme-")), "mods/my-game");
  mkdirSync(join(dir, "docs/screenshots"), { recursive: true });
  writeFileSync(join(dir, "companion.json"), JSON.stringify({ id: "my-game" }));
  writeFileSync(join(dir, "docs/screenshots/map.png"), "png");
  writeFileSync(join(dir, "docs/screenshots/both-screens.jpg"), "jpg");
  writeFileSync(join(dir, "docs/screenshots/huge.png"), Buffer.alloc(1024 * 1024 + 1));
  if (readme !== undefined) writeFileSync(join(dir, "README.md"), `${readme}\n${back}\n`);
  return dir;
}

test("a README with a picture and the install line is fine", async () => {
  expect(await checkReadme(mod(`# My Game\n\n${BOTH}\n![The map](docs/screenshots/map.png)\n\n    ${INSTALL}\n`))).toEqual([]);
});

test("says what is missing", async () => {
  expect(await checkReadme(mod())).toEqual([expect.stringContaining("README.md is missing")]);
  expect(await checkReadme(mod(`# My Game\n\n    ${INSTALL}2\n`))).toEqual([
    expect.stringContaining("the first picture should be docs/screenshots/both-screens.jpg"),
    expect.stringContaining("install line is missing"),
  ]);
});

test("asks for the link to the main page", async () => {
  expect(await checkReadme(mod(`${BOTH}\n\n${INSTALL}\n`, ""))).toEqual([expect.stringContaining("link to the main page is missing")]);
});

test("pictures must be there, small, described and in the repo", async () => {
  const text = `${BOTH} ![a](docs/screenshots/gone.png) ![](docs/screenshots/map.png) ![b](docs/screenshots/huge.png) <img src="https://x.y/z.png">\n\n${INSTALL}\n`;
  expect(await checkReadme(mod(text))).toEqual([
    expect.stringContaining("gone.png does not exist"),
    expect.stringContaining("map.png needs a text"),
    expect.stringContaining("huge.png is larger than 1 MB"),
    expect.stringContaining("is on another site"),
    expect.stringContaining("z.png needs a text"),
  ]);
});

test("a picture inside a comment is not shown, so it does not count", async () => {
  const problems = await checkReadme(mod(`<!--\n${BOTH}\n![The map](docs/screenshots/map.png)\n![b](docs/screenshots/gone.png)\n-->\n\n${INSTALL}\n`));
  expect(problems).toEqual([expect.stringContaining("the first picture should be docs/screenshots/both-screens.jpg")]);
});

test("reads titles, ./ and html pictures too", async () => {
  expect(await checkReadme(mod(`![Both](./docs/screenshots/both-screens.jpg "Both")\n\n${INSTALL}\n`))).toEqual([]);
  expect(await checkReadme(mod(`<img alt="Both" width="300" src="docs/screenshots/both-screens.jpg">\n\n${INSTALL}\n`))).toEqual([]);
  expect(await checkReadme(mod(`${BOTH}\n<img src="docs/screenshots/map.png">\n\n${INSTALL}\n`))).toEqual([expect.stringContaining("map.png needs a text")]);
});

test("the picture of both screens comes first", async () => {
  const problems = await checkReadme(mod(`![The map](docs/screenshots/map.png)\n\n${BOTH}\n\n${INSTALL}\n`));
  expect(problems).toEqual([expect.stringContaining("the first picture should be")]);
});
