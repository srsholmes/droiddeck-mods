import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { defineProtocol, v } from "@mods/kit";
import { checkBuilt, checkPort, checkVersion, replaceFile, startHelper, until } from "./index.ts";

let repo = "";
let mod = "";
const put = (path: string, text: string) => (mkdirSync(dirname(join(repo, path)), { recursive: true }), writeFileSync(join(repo, path), text));
const list = (...paths: string[]) =>
  put(
    "mods/a/game-src/built.sha256",
    paths
      .map(
        (p) =>
          `${createHash("sha256")
            .update(readFileSync(join(repo, p)))
            .digest("hex")}  ${p}\n`,
      )
      .join(""),
  );
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "testing-"));
  mod = join(repo, "mods/a");
  put("game-link/c/link.c", "link");
  put("mods/a/game-src/core/a.cs", "a");
  put("mods/a/game-src/core/obj/left-over.cs", "x");
  put("mods/a/game/a.dll", "binary");
});
afterEach(() => rmSync(repo, { recursive: true }));

test("a shipped file is tied to all of its source", () => {
  const check = () => checkBuilt(mod, { folders: ["game-src/core"], shared: ["game-link/c"], repo });
  expect(check).toThrow("built.sha256 is missing");
  const all = ["game-link/c/link.c", "mods/a/game-src/../game-src/core/a.cs", "mods/a/game/a.dll"];
  list(...all);
  expect(check).not.toThrow();
  list(...all.slice(0, 2));
  expect(check).toThrow("no file of game/");
  list(...all.slice(1));
  expect(check).toThrow("game-link/c/link.c is not in the list");
  list(...all);
  put("mods/a/game-src/core/a.cs", "changed");
  expect(check).toThrow("mods/a/game-src/core/a.cs has changed");
  put("mods/a/game-src/core/a.cs", "a");
  put("mods/a/game-src/core/b.txt", "new");
  expect(check).toThrow("b.txt is not in the list");
  expect(() => checkBuilt(mod, { folders: ["game-src/core"], only: /\.cs$/, repo })).not.toThrow();
});

test("version and port are the same on both sides", () => {
  put("mods/a/companion.json", JSON.stringify({ version: "0.1.2", link: { listen: "tcp://127.0.0.1:27400" } }));
  put("mods/a/game-src/a.c", '#define VERSION "0.1.2"\n#define PORT 27401\n');
  expect(() => checkVersion(mod, { file: "game-src/a.c", pattern: /VERSION "(.+)"/ })).not.toThrow();
  expect(() => checkPort(mod, { file: "game-src/a.c", pattern: /PORT (\d+)/ })).toThrow("port 27401, but companion.json says 27400");
  expect(() => checkVersion(mod, { file: "game-src/a.c", pattern: /Version (.+)/ })).toThrow("nothing matches");
});

/** A game side in a few lines: sends its token, hello, and back what it is told; connects again when cut off. */
const PROGRAM = `
const connect = () => {
  const s = require("net").connect(Number(process.argv[1]), "127.0.0.1");
  const say = (t, more) => s.write(JSON.stringify({ t, v: 1, session: "a", seq: 1, ...more }) + "\\n");
  s.write(process.env.DROIDDECK_COMPANION_TOKEN + "\\n");
  say("hello", { file: require("fs").readFileSync(process.argv[2], "utf8") });
  s.on("data", (d) => say("heard", { text: String(d).trim() }));
  s.on("error", () => {}).on("close", () => setTimeout(connect, 20));
};
console.error("started");
connect();`;
const protocol = defineProtocol({ version: 1, topics: { hello: v.object({ file: v.string() }), heard: v.object({ text: v.string() }), odd: v.object({}) } });
const start = (more = {}) => startHelper({ program: process.execPath, args: (port) => ["-e", PROGRAM, String(port), join(repo, "memory")], protocol, ...more });

test("a helper runs against a stand-in for DroidDeck", async ({ onTestFinished }) => {
  replaceFile(join(repo, "memory"), "one");
  const helper = await start();
  onTestFinished(helper.stop);
  await until(() => expect(helper.newest("hello")).toEqual({ file: "one" }));
  expect(helper.lines[0]).toBe("secret");
  expect(helper.log()).toContain("started");
  expect(helper.newest("odd")).toBeUndefined();
  helper.send("hello"); // the word is in a line of another topic too
  await until(() => expect(helper.newest("heard")).toEqual({ text: "hello" }));
  expect(helper.newest("hello")).toEqual({ file: "one" });
  replaceFile(join(repo, "memory"), "two");
  helper.hangUp();
  await until(() => expect(helper.newest("hello")).toEqual({ file: "two" }));
  expect(helper.connections()).toBe(2);
});

test("a refused helper is heard trying again; a program that is not there says so", async ({ onTestFinished }) => {
  replaceFile(join(repo, "memory"), "one");
  const refused = await start({ refuse: true });
  const missing = await start({ program: join(repo, "nothing") });
  onTestFinished(() => (refused.stop(), missing.stop()));
  await until(() => expect(refused.connections()).toBeGreaterThan(1));
  expect(refused.lines).toEqual([]);
  await until(() => expect(missing.log()).toContain("ENOENT"));
});

test("until gives up with the last error", async () => {
  let n = 0;
  await expect(until(() => { throw new Error(`try ${++n}`); }, 100)).rejects.toThrow(/try [2-9]/); // prettier-ignore
  expect(await until(() => 5)).toBe(5);
});
