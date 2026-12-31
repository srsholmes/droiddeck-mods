import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { checkManifest, exeProblems } from "./manifest.ts";

const good = {
  format: 1,
  id: "my-game",
  name: "My Game",
  version: "0.1.0",
  author: "me",
  description: "",
  games: [{ steam: 1 }],
  page: "page/index.html",
  link: { listen: "tcp://127.0.0.1:27400", token: true },
  permissions: [] as string[],
};

const made: string[] = [];
afterEach(() => Promise.all(made.splice(0).map((d) => rm(d, { recursive: true }))));

async function check(change: object, commands: object = {}): Promise<string[]> {
  const dir = await mkdtemp(join(tmpdir(), "manifest-"));
  made.push(dir);
  await mkdir(join(dir, "src"));
  await writeFile(join(dir, "companion.json"), JSON.stringify({ ...good, ...change }));
  await writeFile(join(dir, "src/protocol.ts"), `export const protocol = { topics: {}, commands: ${JSON.stringify(commands)} };`);
  return checkManifest(dir);
}

test("a complete manifest has no problems", async () => {
  expect(await check({})).toEqual([]);
});

test("the link is local, has one direction, a port in our range and a token", async () => {
  expect((await check({ link: { listen: "tcp://0.0.0.0:27400", token: true } }))[0]).toContain("link.listen");
  expect((await check({ link: { token: true } }))[0]).toContain("exactly one");
  expect((await check({ link: { listen: "tcp://127.0.0.1:27400", connect: "ws://127.0.0.1:27400", token: true } }))[0]).toContain("exactly one");
  expect((await check({ link: { listen: "tcp://127.0.0.1:8080", token: true } }))[0]).toContain("20000 to 29999");
  expect((await check({ link: { listen: "tcp://127.0.0.1:27400" } }))[0]).toContain("link.token");
});

test("installed files stay inside the game's folder and exist", async () => {
  expect((await check({ install: { files: [{ from: "game/a.dll", to: "../a.dll" }] } }))[0]).toContain("must stay inside the folder");
  expect((await check({ install: { files: [{ from: "game/a.dll", to: "/a.dll" }] } }))[0]).toContain("must stay inside the folder");
  expect((await check({ install: { files: [{ from: "game/a.dll", to: "a.dll" }] } }))[0]).toContain("does not exist");
});

test("the exe to replace is a bare name", async () => {
  const files = [{ from: "src", to: "Bin/Win32/MYDS" }];
  expect(await check({ install: { files, exe: { replace: "My Game.exe", with: "MYDS/MYDS.exe" } } })).toEqual([]);
  for (const replace of ["Bin/Win32/Game.exe", "Bin\\Game.exe", "Game"])
    expect((await check({ install: { files, exe: { replace, with: "MYDS/MYDS.exe" } } }))[0]).toContain("bare name");
});

test("what replaces it is installed, seen from the folder of the replaced exe", () => {
  const problems = (withs: string, ...to: string[]) => exeProblems({ files: to.map((t) => ({ to: t })), exe: { replace: "Game.exe", with: withs } });
  expect(problems("DS/DS.exe", "Bin/Win32/DS")).toEqual([]);
  expect(problems("DS/DS.exe", "Bin/DS/DS.exe")).toEqual([]);
  expect(problems("DS.exe", "readme.txt", "x64/DS.exe")).toEqual([]);
  expect(problems("Bin/Win32/DS/DS.exe", "Bin/Win32/DS")).toEqual([]); // fits a game whose exe is at the top
  expect(problems("DS/DS.exe", "Bin/Other", "Bin/MyDS")).toHaveLength(1);
  expect(problems("DS/DS.exe")).toHaveLength(1);
  expect(exeProblems({ downloads: [{ to: "loader" }], exe: { replace: "Game.exe", with: "loader/deep/start.exe" } })).toEqual([]);
  expect(exeProblems({})).toEqual([]);
});

test("downloads are https and pinned to a hash", async () => {
  const sha256 = "a".repeat(64);
  expect(await check({ install: { downloads: [{ url: "https://example.com/a.zip", sha256 }] } })).toEqual([]);
  expect((await check({ install: { downloads: [{ url: "http://example.com/a.zip", sha256 }] } }))[0]).toContain("url");
  expect((await check({ install: { downloads: [{ url: "https://example.com/a.zip" }] } }))[0]).toContain("sha256");
});

test("the commands permission matches the protocol", async () => {
  expect((await check({}, { undo: {} }))[0]).toContain('add "commands"');
  expect((await check({ permissions: ["commands"] }))[0]).toContain('remove "commands"');
});
