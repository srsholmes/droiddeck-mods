import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, expect, test } from "vitest";

let root = "";
const put = async (path: string, text: string) => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), text);
};
const mod = () => join(root, "mods/a");
/** The build needs Bun, and these tests run in Node. */
const inBun = (command: "build" | "pack") => {
  const code = `const { ${command} } = await import(${JSON.stringify(resolve(import.meta.dirname, `${command}.ts`))}); await ${command}(${JSON.stringify(mod())});`;
  return promisify(execFile)("bun", ["-e", code]);
};
const styles = async () => {
  await inBun("build");
  return readFile(join(mod(), "dist/package/page/main.css"), "utf8");
};

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "styles-"));
  await put("mods/a/src/index.html", `<body class="pt-1"></body>`);
  await put("mods/a/src/main.css", "@tailwind utilities;");
  await put(
    "mods/a/src/main.tsx",
    `import "./main.css"; import { used } from "../../../packages/shared/src/index.ts"; document.body.className = used + " pt-2";`,
  );
  await put("mods/a/src/main.test.tsx", `export const never = "pt-3";`);
  await put("packages/shared/src/index.ts", `export * from "./used.tsx"; export * from "./unused.tsx";`);
  await put("packages/shared/src/used.tsx", `export const used = "pt-4";`);
  await put("packages/shared/src/unused.tsx", `export const unused = "pt-5";`);
  await put("packages/other/src/index.tsx", `export const other = "pt-6";`);
});
afterAll(() => rm(root, { recursive: true }));

test("a page's stylesheet holds the classes of the code in the page, and no others", async () => {
  const css = await styles();
  expect([...css.matchAll(/\.pt-(\d)/g)].map((m) => m[1])).toEqual(["1", "2", "4"]);
}, 20_000);

test("a page whose libraries were not found is not packed", async () => {
  await expect(inBun("pack")).rejects.toThrow("page-libraries.txt is empty");
}, 20_000);
