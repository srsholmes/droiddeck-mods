// Runs Program.cs: both C# links, what the page may ask for, Part and ModLog. Needs the .NET SDK (DOTNET, or dotnet on the PATH).
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { createStore, defineProtocol, v, type DroidDeckBridge } from "../../../packages/kit/src/index.ts";

const dotnet = process.env.DOTNET ?? "dotnet";
const env = { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" };
const missing = spawnSync(dotnet, ["--version"], { env }).status !== 0;

test.skipIf(missing && !process.env.CI)("the C# links, Part and ModLog", { timeout: 180_000 }, () => {
  // The game side reads exactly what the page kit writes, so the test takes the line from there.
  let line = "";
  const bridge = { onStatus() {}, onMessage() {}, send: (text: string) => ((line = text), true) } as unknown as DroidDeckBridge;
  const store = createStore(
    defineProtocol({
      version: 3,
      topics: {},
      commands: { hide: v.object({ parts: v.array(v.string()) }), boost: v.object({ name: v.string(), on: v.boolean() }) },
    }),
    bridge,
  );
  store.send("hide", { parts: ["geo", "health"] });
  const hide = line;
  store.send("boost", { name: "speed", on: true });
  store.dispose();
  const run = spawnSync(dotnet, ["run", "--project", join(import.meta.dirname, "Tests.csproj"), "--", hide, line], { env, encoding: "utf8" });
  expect(`${run.stdout}${run.stderr}${run.error ?? ""}`).toMatch(/ok CompanionLink\nok CompanionLink35\nok commands\nok hide\nok Part\nok ModLog\n$/);
});

test("csc.sh takes the newest SDK, not the last by name", ({ onTestFinished }) => {
  const home = mkdtempSync(join(tmpdir(), "csc-"));
  onTestFinished(() => rmSync(home, { recursive: true, force: true }));
  for (const sdk of ["9.0.300", "10.0.99", "10.0.100"]) {
    const csc = join(home, "sdk", sdk, "Roslyn/bincore/csc.dll");
    mkdirSync(dirname(csc), { recursive: true });
    writeFileSync(csc, "");
  }
  const shared = join(home, "shared/Microsoft.NETCore.App");
  mkdirSync(shared, { recursive: true });
  const fake = join(home, "dotnet");
  writeFileSync(fake, `#!/bin/sh\necho "Microsoft.NETCore.App 10.0.0 [${shared}]"\n`);
  chmodSync(fake, 0o755);
  const run = spawnSync("sh", ["-c", `. "${join(import.meta.dirname, "../csc.sh")}" && echo "$CSC"`], { env: { ...env, DOTNET: fake }, encoding: "utf8" });
  expect(run.stdout).toContain("/sdk/10.0.100/");
});
