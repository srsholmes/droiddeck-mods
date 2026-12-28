import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { parseLine, type DroidDeckBridge } from "@mods/kit";
import { protocol } from "../protocol.ts";
import { ConsoleReader, type Reading } from "./console.ts";
import { cachesIn } from "./gamestate.ts";
import { LOG, Lines, startFeed } from "./start.ts";
import { Tail, type Fetch } from "./tail.ts";

const DUMP = `ddc_begin 1 
hostname: Someone's game
map     : d1_canals_06 at: -8152 x, 11270 y, 10 z
# 2 1 "Someone" STEAM_0:0:0 00:10 50 0 active
(localplayer)

m_iHealth integer (78)
m_Local.m_bWearingSuit bool (true)
m_iAmmo[3] integer (96)
m_iAmmo[4] integer (135)
m_iAmmo[9] integer (2)
m_iAmmo[31] integer (7)
(localplayerweapon)

m_iClip1 integer (32)
m_iClip2 integer (-1)
m_iPrimaryAmmoType integer (4)
m_iSecondaryAmmoType integer (9)
m_bInReload bool (false)
Other replacements:

m_iHealth integer (3)
ddc_end 1 
`;

const read = (...parts: string[]) => {
  const out: Reading[] = [];
  const reader = new ConsoleReader((r) => out.push(r));
  parts.forEach((p) => reader.push(p));
  return { out, reader };
};

test("reads one pass, wherever the text is cut", () => {
  const want = {
    map: "d1_canals_06",
    at: [-8152, 11270, 10],
    health: 3,
    suit: true,
    clip: 32,
    type: "SMG1",
    altType: "SMG1_Grenade",
    reloading: false,
    stock: { Pistol: 96, SMG1: 135, SMG1_Grenade: 2 },
  };
  want.health = 78;
  for (let cut = 0; cut <= DUMP.length; cut += 7) expect(read(DUMP.slice(0, cut), DUMP.slice(cut)).out).toEqual([want]);
});

test("name and Steam id never get through", () => {
  expect(JSON.stringify(read(DUMP).out)).not.toMatch(/Someone|STEAM/);
});

test("other console text, a half pass and Windows line ends do no harm", () => {
  expect(read("m_iHealth integer (55)\n", DUMP.slice(0, 200)).out).toEqual([]);
  expect(read("noise\r\n", DUMP.replaceAll("\n", "\r\n")).out).toHaveLength(1);
  expect(read("ddc_begin 1\nUnknown command: g15_dumpplayer\nddc_end 1\n").out).toEqual([{ stock: {} }]);
  expect(read("Loading\n").reader.loop).toBe(false);
});

test("the cheap pass gives only the place and never hides the player", () => {
  const here = "ddc_here 1 \nmap     : d1_canals_06 at: 12225 x, 9220 y, -211 z\nddc_end 1 \n";
  const out = read(DUMP, here).out;
  expect(out[1]).toEqual({ here: true, map: "d1_canals_06", at: [12225, 9220, -211], stock: {} });
  const sent: string[] = [];
  const lines = new Lines((l) => sent.push(l));
  lines.begin("a");
  out.forEach((r) => lines.reading(r));
  lines.reading(out[1]!);
  expect(sent.map((l) => JSON.parse(l).t)).toEqual(["hello", "reading", "place", "vitals", "ammo", "place", "beat"]);
});

test("a crowbar has no ammo type and no magazine", () => {
  const r = read(
    DUMP.replace("Type integer (4)", "Type integer (-1)")
      .replace("AmmoType integer (9)", "AmmoType integer (-1)")
      .replace("Clip1 integer (32)", "Clip1 integer (-1)"),
  ).out[0];
  expect([r?.type, r?.altType, r?.clip]).toEqual([undefined, undefined, undefined]);
});

test("lines fit the protocol, repeat nothing and beat when nothing changed", () => {
  const sent: string[] = [];
  const lines = new Lines((l) => sent.push(l));
  lines.begin("a");
  const r = read(DUMP).out[0]!;
  lines.reading(r);
  lines.reading(r);
  lines.reading({ stock: {} });
  for (const l of sent) expect(parseLine(protocol, l)).toMatchObject({ ok: true });
  expect(sent.map((l) => JSON.parse(l).t)).toEqual(["hello", "reading", "place", "vitals", "ammo", "beat", "reading"]);
});

test("health and ammo are called old when the full pass is late, as at 30 fps, and only then", () => {
  const [full, here] = read(DUMP, "ddc_here 1 \nmap     : d1_canals_06 at: 1 x, 2 y, 3 z\nddc_end 1 \n").out as [Reading, Reading];
  const olds = (second: number) => {
    const sent: string[] = [];
    const lines = new Lines((l) => sent.push(l));
    lines.begin("a");
    // Two rounds of the loop: a full pass, then three cheap ones.
    for (let i = 0; i < 9; i++) lines.reading(i % 4 ? here : full, i * second);
    for (const l of sent) expect(parseLine(protocol, l)).toMatchObject({ ok: true });
    return sent
      .map((l) => JSON.parse(l))
      .filter((l) => l.t === "reading")
      .map((l) => l.old === true);
  };
  expect(olds(1000)).toEqual([false]);
  expect(olds(2000)).toEqual([false, true, false, true, false]);
});

/** A file served four ways: a real 206, Android's 200 with only the part, the whole file, and an error past the end. */
function server(mode: "206" | "android" | "whole") {
  const file = { text: null as string | null, ranged: 0 };
  const fetcher: Fetch = async (_url, init) => {
    if (file.text === null) return new Response("", { status: 404 });
    const range = /bytes=(\d+)-/.exec(new Headers(init?.headers).get("Range") ?? "")?.[1];
    const bytes = new TextEncoder().encode(file.text);
    if (range === undefined || mode === "whole") return new Response(bytes);
    file.ranged++;
    if (Number(range) >= bytes.length) {
      if (mode === "206") return new Response("", { status: 416 });
      throw new TypeError("Failed to fetch");
    }
    return new Response(bytes.slice(Number(range)), { status: mode === "206" ? 206 : 200 });
  };
  return { file, tail: new Tail("/game/x", fetcher) };
}

for (const mode of ["206", "android", "whole"] as const)
  test(`follows a growing file (${mode})`, async () => {
    const { file, tail } = server(mode);
    const old = Array.from({ length: 40 }, (_, i) => `old line ${i}`).join("\n");
    file.text = old;
    expect(await tail.poll()).toEqual({ kind: "opened" });
    expect(await tail.poll()).toEqual({ kind: "same" });
    file.text += "new é";
    expect(await tail.poll()).toEqual({ kind: "more", text: "new é" });
    file.text += "x".repeat(200);
    expect(await tail.poll()).toEqual({ kind: "more", text: "x".repeat(200) });
    file.text = "fresh";
    expect(await tail.poll()).toEqual({ kind: "restarted", text: "fresh" });
    file.text = `fresh${"y".repeat(900)}`;
    expect(await tail.poll()).toEqual({ kind: "more", text: "y".repeat(900) });
    file.text = "z".repeat(5000);
    expect(await tail.poll()).toEqual({ kind: "restarted", text: "z".repeat(5000) });
    file.text = null;
    expect(await tail.poll()).toEqual({ kind: "missing" });
    file.text = "again";
    expect(await tail.poll()).toEqual({ kind: "restarted", text: "again" });
    if (mode !== "whole") expect(file.ranged).toBeGreaterThan(3);
  });

test("caches in the game's own file", () => {
  const file = (value: string, data: string) =>
    `"GameState"\n{\n "1"\n {\n "id" "42" "value" "3"\n }\n "2"\n {\n "id" "86"\n "value" "${value}"\n "data" "${data}"\n }\n}`;
  expect(cachesIn(file("0", "5"))).toEqual(["KLEINERSLAB", "VENTCRAWL"]);
  expect(cachesIn(file("0", "0x100000000000"))).toEqual(["EXITCATWALK"]);
  expect(cachesIn(file("0", "0"))).toEqual([]);
  expect(cachesIn(file("1", "0"))).toHaveLength(45);
  expect(cachesIn(file("0", "?"))).toBeNull();
  expect(cachesIn('"GameState"\n{\n}\n')).toBeNull();
});

test("the loop in the game always waits, and starting it again stops the old one", () => {
  const cfg = (name: string) => readFileSync(join(import.meta.dirname, "../../game/cfg", name), "utf8");
  // "wait" only counts inside the line it stands in, so a loop without its own would hang the game.
  const loops = cfg("ddc_start.cfg").match(/^alias ddc_loop\d .*$/gm) ?? [];
  expect(loops).toHaveLength(3);
  for (const [i, l] of loops.entries()) expect(l).toMatch(new RegExp(`^alias ddc_loop${i} "ddc_read; wait 120;( ddc_here; wait 120;){3} ddc_next${i}"$`));
  for (const i of [0, 1, 2]) {
    const arm = cfg(`ddc_arm${i}.cfg`);
    for (const j of [0, 1, 2]) expect(arm).toContain(`alias ddc_next${j} "${i === j ? `ddc_loop${i}` : ""}"`);
    expect(arm).toContain(`exec ddc_arm${(i + 1) % 3}.cfg`);
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The feed against a log that `write` changes. Every look at it takes `took` ms and gets the whole file, as on Android. */
function feed(took: number) {
  vi.useFakeTimers();
  const log: { text?: string } = {};
  vi.stubGlobal("fetch", async (url: string) => {
    if (url !== LOG) return new Response("", { status: 404 });
    await new Promise((r) => setTimeout(r, took));
    return log.text === undefined ? new Response("", { status: 404 }) : new Response(log.text);
  });
  const bridge = { gameFileUrl: (p: string) => p } as unknown as DroidDeckBridge;
  startFeed(bridge);
  const lines: { t: string; session: string; at: number; health?: number }[] = [];
  const status: string[] = [];
  bridge.onMessage((line) => lines.push({ ...JSON.parse(line), at: Date.now() }));
  bridge.onStatus((s) => status.push(s));
  return { log, lines, status };
}

test("yesterday's log is no game, a fresh one starts a session, and a lost one ends it", async () => {
  const { log, lines, status } = feed(5);
  log.text = "an old line\n".repeat(20) + DUMP;
  await vi.advanceTimersByTimeAsync(2000);
  expect(lines).toEqual([]);
  log.text = DUMP;
  await vi.advanceTimersByTimeAsync(2000);
  expect(status).toEqual(["waiting", "connected"]);
  expect(lines[0]!.t).toBe("hello");
  expect(lines.find((l) => l.t === "vitals")?.health).toBe(78);
  log.text = undefined;
  await vi.advanceTimersByTimeAsync(2000);
  expect(status.at(-1)).toBe("waiting");
  log.text = DUMP;
  await vi.advanceTimersByTimeAsync(2000);
  expect(status.at(-1)).toBe("connected");
  expect(new Set(lines.map((l) => l.session)).size).toBe(2);
});

test("a log that is slow to read never makes a running game look quiet", async () => {
  for (const took of [100, 600, 1500]) {
    const { log, lines } = feed(took);
    log.text = "an old line\n".repeat(20);
    await vi.advanceTimersByTimeAsync(10_000);
    log.text = DUMP;
    for (let s = 0; s < 60; s++) {
      await vi.advanceTimersByTimeAsync(1000);
      log.text += DUMP;
    }
    const gaps = lines.slice(1).map((l, i) => l.at - lines[i]!.at);
    expect(lines.length).toBeGreaterThan(10);
    expect(Math.max(...gaps)).toBeLessThan(6000);
  }
});
