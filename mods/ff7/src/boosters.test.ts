// boosters.c on a made-up FFNx, and on the real one when FFNX_DRIVER says where an AF3DN.P is.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStore, type DroidDeckBridge } from "@mods/kit";
import { afterAll, beforeAll, expect, test } from "vitest";
import { protocol } from "./protocol.ts";

const src = join(import.meta.dirname, "../game-src");
const dir = mkdtempSync(join(tmpdir(), "ff7-boosters-"));
beforeAll(() => {
  const flags = ["-std=c11", "-Wall", "-Wextra", "-Werror", "-fsanitize=undefined,address", "-fno-sanitize-recover"];
  execFileSync("cc", [...flags, "-o", join(dir, "boosters"), join(src, "test/boosters.c"), join(src, "boosters.c")]);
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true }));

const run = (driver: string, ...commands: string[]) =>
  execFileSync(join(dir, "boosters"), [driver], { input: commands.join("\n") + "\n" })
    .toString()
    .trimEnd()
    .split("\n");
const state = (line: string | undefined) => JSON.parse(`{${line!.slice(1)}}`) as object;

/** The very lines the page writes. */
const page: string[] = [];
const { send, dispose } = createStore(protocol, { onStatus() {}, onMessage() {}, send: (line: string) => page.push(line) > 0 } as unknown as DroidDeckBridge);
afterAll(dispose);
const says = (act: () => void) => (act(), `do ${page.pop()}`);

const everything = (driver: string) => {
  const [found, ...rest] = run(
    driver,
    "state 0", // before FFNx has set its speed
    says(() => send("speed", { times: 2 })),
    "start",
    "state 1",
    says(() => send("speed", { times: 1.5 })),
    "raw",
    says(() => send("boost", { name: "calm", on: true })),
    says(() => send("boost", { name: "attack", on: true })),
    says(() => send("boost", { name: "voice", on: false })),
    "raw",
    "state 0",
    says(() => send("speed", { times: 1 })),
    says(() => send("boost", { name: "calm", on: false })),
    says(() => send("boost", { name: "attack", on: false })),
    "raw",
    says(() => send("press", { what: "film" })),
    says(() => send("press", { what: "music" })),
    says(() => send("press", { what: "reset" })),
    "break",
    "state 1",
    says(() => send("speed", { times: 2 })),
  );
  expect(state(rest[0])).toEqual({ state: "waiting", on: [], can: [] });
  expect(rest[1]).toBe("0");
  expect(state(rest[2])).toEqual({ state: "ok", speed: 1, on: ["voice"], can: ["speed", "calm", "attack", "voice", "film", "music", "reset"] });
  expect(rest.slice(3, 5)).toEqual(["1", "0000010100000000000000000000f83f01000000"]);
  expect(rest.slice(5, 9)).toEqual(["1", "1", "1", "0000010100000000000000000000f83f00010000"]);
  expect(state(rest[9])).toEqual({ state: "ok", speed: 1.5, on: ["calm", "attack"], can: ["speed", "calm", "attack", "voice"] });
  expect(rest.slice(10, 14)).toEqual(["1", "1", "1", "0000010000000000000000000000f03f01000000"]); // as it started
  expect(rest.slice(14, 17)).toEqual(["2", "3", "4"]);
  expect(state(rest[17])).toEqual({ state: "waiting", on: [], can: [] }); // not what we know: hands off
  expect(rest[18]).toBe("0");
  return found;
};

test("a made-up FFNx: finds the switches by the code that uses them, and changes nothing else", () => {
  expect(everything("made-up")).toBe("found 10004010 10004100");
});

test.skipIf(!process.env.FFNX_DRIVER)("the real FFNx", () => {
  expect(everything(process.env.FFNX_DRIVER!)).toMatch(/^found [1-9a-f][0-9a-f]+ [1-9a-f][0-9a-f]+$/);
});

test("an FFNx that keeps them elsewhere, or two that look alike: hands off", () => {
  for (const driver of ["moved", "twice"]) {
    const [found, off, done] = run(driver, "state 1", 'do {"c":"speed","v":1,"id":1,"args":{"times":2}}');
    expect(found).toBe("FFNx looks different 0 0");
    expect(state(off)).toEqual({ state: "off", on: [], can: [] });
    expect(done).toBe("0");
  }
});

test("only the exact lines of the page count", () => {
  const junk = [
    "",
    "{",
    "speed",
    '{"c":"speed","v":2,"id":1,"args":{"times":2}}',
    '{"c":"speed","v":1,"id":,"args":{"times":2}}',
    '{"c":"speed","v":1,"id":1,"args":{"times":9}}',
    '{"c":"speed","v":1,"id":1,"args":{"times":2}',
    '{"c":"boost","v":1,"id":1,"args":{"name":"gil","on":true}}',
    '{"c":"press","v":1,"id":1,"args":{"what":"quit"}}',
    `{"c":"speed","v":1,"id":${"1".repeat(200)},"args":{"times":2}}`,
  ];
  const [, before, ...rest] = run("made-up", "start", "raw", ...junk.map((j) => `do ${j}`), "raw");
  expect(rest).toEqual([...junk.map(() => "0"), before]);
});
