// bun run check [mod id ...]: formatting, types, unit tests and every mod's own check, side by side.
import { readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const wanted = process.argv.slice(2);
const mods = (await readdir(join(root, "mods"))).filter((id) => existsSync(join(root, "mods", id, "companion.json"))).sort();
const missing = wanted.filter((id) => !mods.includes(id));
if (missing.length) throw new Error(`no such mod: ${missing.join(", ")}`);
const dirs = wanted.length ? wanted.map((id) => `mods/${id}`) : ["template", ...mods.map((id) => `mods/${id}`)];

const jobs: { name: string; cmd: string[]; dir: string }[] = [
  { name: "formatting", cmd: ["bun", "run", "format:check"], dir: "." },
  { name: "types of packages and scripts", cmd: ["bun", "run", "tsc", "--noEmit", "-p", "tsconfig.json"], dir: "." },
  { name: "unit tests", cmd: ["bun", "run", "test"], dir: "." },
  ...dirs.map((dir) => ({ name: dir, cmd: ["bun", "run", "check"], dir })),
];

/** Each mod check starts a browser, so only a few run at once. */
const AT_ONCE = 4;
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const run = Bun.spawn(job.cmd, { cwd: join(root, job.dir), stdout: "pipe", stderr: "pipe" });
    const [out, err, code] = await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text(), run.exited]);
    console.log(`${code ? "FAIL" : "ok  "} ${job.name}`);
    if (code) {
      process.exitCode = 1;
      console.log(`${out}${err}`.trim().replace(/^/gm, "     "));
    }
  }
}
await Promise.all(Array.from({ length: AT_ONCE }, worker));
