import { rm } from "node:fs/promises";
import { join } from "node:path";
import { build } from "./build.ts";

export async function pack(dir: string): Promise<string> {
  const root = await build(dir);
  // Every companion's page has libraries in it, so an empty file means they were not recognised.
  const licences = Bun.file(join(root, "licenses/page-libraries.txt"));
  if (!(await licences.text()).trim())
    throw new Error("licenses/page-libraries.txt is empty: the page's libraries were not found, so their licences are missing");
  const m = await Bun.file(join(root, "companion.json")).json();
  const file = join(dir, "dist", `${m.id}-${m.version}.ddcompanion`);
  await rm(file, { force: true });
  const zip = Bun.spawnSync(["zip", "-qrX", file, ".", "-x", ".*", "*/.*"], { cwd: root });
  if (zip.exitCode) throw new Error(zip.stderr.toString());
  return file;
}
