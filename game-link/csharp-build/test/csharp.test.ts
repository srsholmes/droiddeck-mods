// Runs Program.cs: both C# links, Part and ModLog. Needs the .NET SDK (DOTNET, or dotnet on the PATH).
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "vitest";

const dotnet = process.env.DOTNET ?? "dotnet";
const env = { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" };
const missing = spawnSync(dotnet, ["--version"], { env }).status !== 0;

test.skipIf(missing && !process.env.CI)("the C# links, Part and ModLog", { timeout: 180_000 }, () => {
  const run = spawnSync(dotnet, ["run", "--project", join(import.meta.dirname, "Tests.csproj")], { env, encoding: "utf8" });
  expect(`${run.stdout}${run.stderr}${run.error ?? ""}`).toMatch(/ok CompanionLink\nok CompanionLink35\nok Part\nok ModLog\n$/);
});
