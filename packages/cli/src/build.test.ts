import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

vi.mock("./css.ts", () => ({ tailwind: () => ({}) })); // needs Bun, and only the licences are tested here
const { sharedLicences } = await import("./build.ts");

let root = "";
const put = async (folder: string, name: string, dependencies: string[]) => {
  await mkdir(join(root, folder), { recursive: true });
  await writeFile(join(root, folder, "package.json"), JSON.stringify({ name, dependencies: Object.fromEntries(dependencies.map((d) => [d, "workspace:*"])) }));
};
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "licences-"));
  await put("packages/art", "@mods/art", ["react"]);
  await put("packages/hades", "@mods/hades-shared", ["@mods/art"]);
  await mkdir(join(root, "packages/art/licenses"));
  await writeFile(join(root, "packages/art/licenses/bcdec-MIT.txt"), "Copyright someone\n");
  await put("mods/direct", "@mods/direct", ["@mods/art"]);
  await put("mods/through", "@mods/through", ["@mods/hades-shared"]);
  await put("mods/none", "@mods/none", ["react"]);
});
afterAll(() => rm(root, { recursive: true }));

test("a package carries the licences of others' work in the shared code it uses", async () => {
  const of = (id: string) => sharedLicences(join(root, "mods", id), join(root, "packages"));
  expect(await of("direct")).toEqual(["bcdec-MIT\n\nCopyright someone\n"]);
  expect(await of("through")).toEqual(await of("direct"));
  expect(await of("none")).toEqual([]);
});
