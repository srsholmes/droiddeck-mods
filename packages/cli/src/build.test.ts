import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

vi.mock("./css.ts", () => ({ tailwind: () => ({}) })); // needs Bun, and only the licences are tested here
const { licences } = await import("./build.ts");

let root = "";
const put = async (path: string, text: string) => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), text);
};
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "licences-"));
  for (const name of ["react", "@scope/tool", "bare"]) await put(`node_modules/${name}/package.json`, JSON.stringify({ name, version: "1.2.3" }));
  await put("node_modules/react/LICENSE", "React's text\n");
  await put("node_modules/@scope/tool/LICENSE.md", "The tool's text");
  await put("packages/art/licenses/bcdec-MIT.txt", "bcdec's text\n");
});
afterAll(() => rm(root, { recursive: true }));
const of = (...files: string[]) => licences(files.map((f) => join(root, f)));

test("the page carries the licence of everything in it, once", async () => {
  expect(
    await of(
      "node_modules/react/index.js",
      "node_modules/react/cjs/react.js",
      "node_modules/@scope/tool/a.js",
      "packages/art/src/bc7.ts",
      "packages/ui/src/a.ts",
      "mods/a/src/app.tsx",
    ),
  ).toBe("@scope/tool 1.2.3\n\nThe tool's text\n\n----\n\nreact 1.2.3\n\nReact's text\n\n----\n\nbcdec-MIT\n\nbcdec's text\n");
});

test("a library without a licence stops the build", async () => {
  await expect(of("node_modules/bare/index.js")).rejects.toThrow("bare has no licence file");
});
