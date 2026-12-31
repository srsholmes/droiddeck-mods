import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { readBlocks } from "../../../packages/art/src/blocks.ts";
import { buildNative, startHelper, until } from "../../../packages/cli/src/testing/index.ts";
import { defineProtocol, v } from "../../../packages/kit/src/index.ts";
import { archive } from "./archive.ts";

const names = v.array(v.string());
const protocol = defineProtocol({
  version: 1,
  topics: {
    art: v.object({ state: v.string(), ready: names, missing: names }),
  },
});
const vbf = join(import.meta.dirname, "..");
let program: string;
beforeAll(() => void (program = buildNative([join(vbf, "vbf.c"), join(vbf, "test/toy.c")], [`-I${vbf}`])), 60_000);

/** Three blocks: one that packs well, one of noise that does not, and a short rest. */
const large = Uint8Array.from({ length: 140_000 }, (_, i) => (i < 65536 ? i >> 9 : (Math.imul(i, 2654435761) >>> 13) ^ (i >> 3)));
const files = {
  "a/one.bin": Buffer.from("first"),
  "x/other.bin": Buffer.from("not asked for"),
  "a/two.bin": large,
  "m/map.bin": Buffer.alloc(3000, 7),
};

function folder(made: Uint8Array | undefined, caches = ["core", "map", "none"]) {
  const dir = mkdtempSync(join(tmpdir(), "vbf-"));
  if (made) writeFileSync(join(dir, "toy.vbf"), made);
  for (const name of caches) writeFileSync(join(dir, `${name}.bin`), "");
  return dir;
}
async function run(dir: string, done: (fn: () => void) => void) {
  const helper = await startHelper({
    program,
    args: (port) => [join(dir, "memory"), dir, dir, String(port)],
    protocol,
  });
  done(helper.stop);
  return until(() => {
    const art = helper.newest("art");
    expect(["ready", "failed"]).toContain(art?.state);
    return { art, log: helper.log() };
  });
}
const cache = (dir: string, name: string) => {
  const b = readFileSync(join(dir, `${name}.bin`));
  return readBlocks(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
};

test("copies what is there, names what is not, and the page reads it back", async ({ onTestFinished }) => {
  const dir = folder(archive(files));
  expect((await run(dir, onTestFinished)).art).toEqual({
    state: "ready",
    ready: ["core", "map"],
    missing: ["gone"],
  });
  const core = cache(dir, "core");
  expect([...core.keys()]).toEqual(["one", "two"]);
  expect(Buffer.from(await core.get("one")!()).toString()).toBe("first");
  expect(Buffer.from(await core.get("two")!()).equals(large)).toBe(true);
  expect(await cache(dir, "map").get("map")!()).toHaveLength(3000);
  expect(cache(dir, "none").size).toBe(0);
});

test("copies nothing the second time, everything after an update of the game", async ({ onTestFinished }) => {
  const dir = folder(archive(files));
  await run(dir, onTestFinished);
  const before = statSync(join(dir, "core.bin")).mtimeMs;
  const second = await run(dir, onTestFinished);
  expect(second.log).toContain("0 copied now");
  expect(second.art).toEqual({
    state: "ready",
    ready: ["core", "map"],
    missing: ["gone"],
  });
  expect(statSync(join(dir, "core.bin")).mtimeMs).toBe(before);
  writeFileSync(
    join(dir, "toy.vbf"),
    archive({
      ...files,
      "a/one.bin": Buffer.from("changed"),
      "a/gone.bin": Buffer.from("now here"),
    }),
  );
  expect((await run(dir, onTestFinished)).art).toMatchObject({
    state: "ready",
    missing: [],
  });
  expect(Buffer.from(await cache(dir, "core").get("one")!()).toString()).toBe("changed");
});

test("a half-written file is written again", async ({ onTestFinished }) => {
  const dir = folder(archive(files));
  await run(dir, onTestFinished);
  const half = readFileSync(join(dir, "core.bin")).subarray(0, 4000);
  writeFileSync(join(dir, "core.bin"), half);
  expect(() => cache(dir, "core")).toThrow("not complete");
  expect((await run(dir, onTestFinished)).art.state).toBe("ready");
  expect(cache(dir, "core").size).toBe(2);
});

test("no archive, a broken one, or no file to write into: failed, and nothing is created", async ({ onTestFinished }) => {
  expect((await run(folder(undefined), onTestFinished)).art).toMatchObject({
    state: "failed",
    ready: [],
  });
  expect((await run(folder(Buffer.alloc(5000, 1)), onTestFinished)).art).toMatchObject({ state: "failed", ready: [] });
  const cut = archive(files);
  cut.writeUInt32LE(0xfffffff0, 16 + 48 * 4); // the names would reach far beyond the end
  expect((await run(folder(cut), onTestFinished)).art).toMatchObject({
    state: "failed",
    ready: [],
  });
  const dir = folder(archive(files), ["map", "none"]);
  expect((await run(dir, onTestFinished)).art).toMatchObject({
    state: "failed",
    ready: ["map"],
  });
  expect(() => statSync(join(dir, "core.bin"))).toThrow();
});
