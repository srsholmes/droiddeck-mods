import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { checkManifest } from "./manifest.ts";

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
