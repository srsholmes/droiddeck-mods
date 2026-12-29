#!/usr/bin/env bun
// companion <dev|build|check|shots|pack> [package dir], companion both <top.png> <bottom.png> -- see AGENTS.md
import { resolve } from "node:path";
import { both } from "./both.ts";
import { build } from "./build.ts";
import { checkManifest } from "./manifest.ts";
import { checkFixtures } from "./fixtures.ts";
import { dev } from "./dev.ts";
import { pack } from "./pack.ts";
import { checkReadme } from "./readme.ts";
import { shots } from "./shots.ts";
import { checkStandards } from "./standards.ts";

const [command = "", dirArg = "."] = process.argv.slice(2);
const dir = resolve(dirArg);

function report(title: string, problems: string[]) {
  console.log(`${problems.length ? "FAIL" : "ok  "} ${title}`);
  for (const p of problems) console.log(`     - ${p}`);
  if (problems.length) process.exitCode = 1;
}

switch (command) {
  case "dev":
    await dev(dir);
    break;
  case "build":
    console.log(await build(dir));
    break;
  case "shots":
    report("screenshots", await shots(dir));
    break;
  case "check": {
    const tsc = Bun.spawnSync(["bunx", "--no-install", "tsc", "--noEmit", "-p", dir], { cwd: dir });
    report("types", tsc.exitCode ? tsc.stdout.toString().trim().split("\n") : []);
    report("companion.json", await checkManifest(dir));
    report("fixtures match the protocol", await checkFixtures(dir));
    report("README for players", await checkReadme(dir));
    if (!process.exitCode) report("page in Chromium 109, every fixture", await shots(dir));
    report("standards, see AGENTS.md", await checkStandards(dir));
    break;
  }
  case "both": {
    const [, top, bottom] = process.argv.slice(2);
    if (top && bottom) console.log(await both(top, bottom, process.cwd()));
    else report("companion both <top.png> <bottom.png>, in the mod's folder", ["two screenshots of the same moment are needed"]);
    break;
  }
  case "pack":
    report("companion.json", await checkManifest(dir));
    if (!process.exitCode) console.log(await pack(dir));
    break;
  default:
    console.error("usage: companion <dev|build|check|shots|pack> [package dir], or companion both <top.png> <bottom.png>");
    process.exitCode = 2;
}
