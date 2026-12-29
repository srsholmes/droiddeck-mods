// bun run check [mod id ...]: formatting, types, unit tests and every mod's own check, side by side.
//   --repo          only formatting, types and unit tests
//   --mods          only the mods' own checks
//   --since <ref>   only the mods that the changes since <ref> can affect
import { parseArgs } from "node:util";
import { join } from "node:path";
import { affected, modFolders, root } from "./mods.ts";

const { values: only, positionals } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: { repo: { type: "boolean" }, mods: { type: "boolean" }, since: { type: "string" } },
});
const mods = await modFolders();
let wanted = positionals;
let dirs = ["template", ...mods.map((id) => `mods/${id}`)];
if (only.since) {
  const files = (await Bun.$`git diff --name-only ${only.since}...HEAD`.cwd(root).text()).split("\n").filter(Boolean);
  const lockfile = await Bun.$`git diff ${only.since}...HEAD -- bun.lock`.cwd(root).text();
  wanted = affected(files, mods, lockfile);
  dirs = ["template", ...wanted.map((id) => `mods/${id}`)];
} else if (wanted.length) dirs = wanted.map((id) => `mods/${id}`);
const missing = wanted.filter((id) => !mods.includes(id));
if (missing.length) throw new Error(`no such mod: ${missing.join(", ")}`);

type Job = { name: string; cmd: string[]; dir: string };
const repo: Job[] = [
  { name: "formatting", cmd: ["bun", "run", "format:check"], dir: "." },
  { name: "types of packages and scripts", cmd: ["bun", "run", "tsc", "--noEmit", "-p", "tsconfig.json"], dir: "." },
  { name: "unit tests", cmd: ["bun", "run", "test"], dir: "." },
];
const own: Job[] = dirs.map((dir) => ({ name: dir, cmd: ["bun", "run", "check"], dir }));
if (only.since) console.log(`mods to check: ${wanted.join(", ") || "none"}`);
const jobs = [...(only.mods ? [] : repo), ...(only.repo ? [] : own)];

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
