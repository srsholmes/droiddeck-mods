import { rm } from "node:fs/promises";
import { join } from "node:path";
import { build } from "./build.ts";

export async function pack(dir: string): Promise<string> {
  const root = await build(dir);
  const m = await Bun.file(join(root, "companion.json")).json();
  const file = join(dir, "dist", `${m.id}-${m.version}.ddcompanion`);
  await rm(file, { force: true });
  const zip = Bun.spawnSync(["zip", "-qrX", file, ".", "-x", ".*", "*/.*"], { cwd: root });
  if (zip.exitCode) throw new Error(zip.stderr.toString());
  return file;
}
