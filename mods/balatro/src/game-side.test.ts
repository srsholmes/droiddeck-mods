import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseLine } from "@mods/kit";
import { describe, expect, test } from "vitest";
import { version } from "../companion.json";
import { protocol } from "./protocol.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const lua = (...args: string[]) => execFileSync("luajit", [at("../game-src/pretend-game.lua"), ...args], { encoding: "utf8" });
const missing = spawnSync("luajit", ["-v"]).error !== undefined;
if (missing) console.warn("LuaJIT is not installed: the game-side mod is NOT tested in this run");

test("the game side says the version of the package", () => {
  expect(readFileSync(at("../game/companion/companion.lua"), "utf8")).toContain(`local VERSION = "${version}"`);
});

describe.skipIf(missing)("the mod in a pretend game", () => {
  test("a dry run changes nothing, and what it says comes true", () => expect(lua("selftest").trim()).toBe("ok"));
  const names = missing ? [] : lua("list").trim().split("\n");
  test.each(names)("%s: what it sends is what the page expects, and is the fixture", (name) => {
    const sent = lua("fixture", name);
    for (const line of sent.trim().split("\n")) expect(parseLine(protocol, line)).toMatchObject({ ok: true });
    expect(sent).toBe(readFileSync(at(`../fixtures/${name}.jsonl`), "utf8"));
  });
});
