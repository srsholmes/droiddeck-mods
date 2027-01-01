import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseLine } from "@mods/kit";
import { describe, expect, test } from "vitest";
import { protocol } from "./protocol.ts";

/** Runs the real mod in a pretend game (game-src/pretend-game.lua). Needs LuaJIT: the game's Lua is 5.1 too. */
const script = fileURLToPath(new URL("../game-src/pretend-game.lua", import.meta.url));
const lua = (...args: string[]) => execFileSync("luajit", [script, ...args], { encoding: "utf8" }).replaceAll("\r\n", "\n"); // Windows
const missing = spawnSync("luajit", ["-v"]).error !== undefined;
if (missing) console.warn("LuaJIT is not installed: the game-side mod is NOT tested in this run");

describe.skipIf(missing)("the mod in a pretend game", () => {
  test("late readers, odd values, a taken port, errors, a new world", () => expect(lua("selftest").trim()).toBe("ok"));
  const names = missing ? [] : lua("list").trim().split("\n");
  test.each(names)("%s: what it sends is what the page expects, and is the fixture", (name) => {
    const sent = lua("fixture", name);
    for (const line of sent.trim().split("\n")) expect(parseLine(protocol, line)).toMatchObject({ ok: true });
    // The lines that press a button are ours.
    const fixture = readFileSync(new URL(`../fixtures/${name}.jsonl`, import.meta.url), "utf8").replace(/^\{"tap".*\n/gm, "");
    expect(sent).toBe(fixture);
  });
});
