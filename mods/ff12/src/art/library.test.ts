import { readBlocks } from "@mods/art";
import { afterEach, expect, test, vi } from "vitest";
import { files } from "../../game-src/test/made-up-world.ts";
import { readLibrary } from "./library.ts";
import { fog, inkPixels } from "./paint.ts";
import { createArt } from "./store.ts";

const made = files();
const buffer = (b: Buffer) => Uint8Array.from(b).buffer;

test("everything of core.bin, and one bad piece costs only its own names", async () => {
  const pieces = readBlocks(buffer(made.core));
  const all = await readLibrary((key) => pieces.get(key)!());
  expect(all.problems).toEqual([]);
  expect([all.jobs.length, all.boards.every((b) => b?.width === 24), all.areas.get(41), all.hunts.length, all.layouts[1]?.places.length]).toEqual([
    12,
    true,
    "The Long Terrace",
    3,
    5,
  ]);
  const some = await readLibrary((key) =>
    key === "battle" ? Promise.resolve(new Uint8Array(9)) : key === "board3" ? Promise.reject(new Error("gone")) : pieces.get(key)!(),
  );
  expect(some.problems.map((p) => p.what)).toEqual(["Names of items, gambits and licences", "Licence board 3"]);
  expect([some.names, some.boards[2], some.areas.get(41)]).toEqual([undefined, undefined, "The Long Terrace"]);
});

test("one bad table of names leaves the others", async () => {
  const pieces = readBlocks(buffer(made.core));
  const battle = Uint8Array.from(await pieces.get("battle")!());
  const view = new DataView(battle.buffer);
  battle[view.getUint32(4 + 4 * 41, true)] = 0; // the elements
  const { names, problems } = await readLibrary((key) => (key === "battle" ? Promise.resolve(battle) : pieces.get(key)!()));
  expect([names?.elements.size, names?.statuses.size, problems.length]).toEqual([0, 12, 1]);
});

afterEach(() => void vi.unstubAllGlobals());
const settled = () => new Promise((r) => setTimeout(r, 250));

test("the store: core first, regions when asked for and only the last two kept", async () => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (name: string) => {
    asked.push(name);
    const file = name === "core" ? made.core : name === "map09" ? undefined : made.map01;
    return {
      ok: !!file,
      status: file ? 200 : 404,
      arrayBuffer: async () => buffer(file!),
    };
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { regions, library, shelf, offer } = createArt(async () => "url");
  regions.want("map01");
  expect(asked).toEqual([]);
  offer(["core", "map01", "map02", "map03", "map09"], (n) => n);
  regions.want("map01");
  await settled();
  expect([library()?.problems, shelf.get("symbol:28")]).toEqual([[], "url"]);
  expect(regions.get("map01")).toMatchObject({
    sheets: { length: 5 },
    inked: { length: 5 },
  });
  regions.want("map02");
  regions.want("map01"); // seen last, so it is map02 that goes
  regions.want("map03");
  await settled();
  expect(["map01", "map02", "map03"].map((n) => typeof regions.get(n))).toEqual(["object", "undefined", "object"]);
  regions.want("map09");
  await settled();
  expect(regions.get("map09")).toBe("failed");
  expect(regions.failures()).toEqual([{ what: "map09", why: "map09.bin: 404" }]);
  regions.want("map09"); // coming back tries again
  expect([regions.get("map09"), regions.failures()]).toEqual(["waiting", []]);
  await settled();
  offer(["core", "map09"], (n) => n);
  expect(regions.get("map09")).toBeUndefined();
});

test("fog: explored tiles whole, the corners beside them half", () => {
  const { width, height, alpha } = fog([[true, false, false]]);
  expect([width, height]).toEqual([6, 2]);
  expect([...alpha.subarray(0, 6)]).toEqual([255, 255, 120, 0, 0, 0]);
  expect([...fog([[true, false, false]], 74).alpha.subarray(0, 6)]).toEqual([255, 255, 120, 74, 74, 74]);
});
test("ink: nothing on bare paper, darker where it is thick", () => {
  const { rgba } = inkPixels({ width: 6, height: 1, ink: Uint8Array.from([0, 0, 30, 30, 128, 128]) }, true);
  expect(rgba[3]).toBe(0);
  expect(rgba[4 * 4 + 3]).toBeGreaterThan(rgba[4 * 2 + 3]!);
  expect(rgba[4 * 4]).toBeLessThan(rgba[4 * 2]!);
});
