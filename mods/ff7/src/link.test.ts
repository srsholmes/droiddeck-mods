// The DLL's link to DroidDeck: main.c with a few stand-ins for Windows, talking to a real socket.
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type AddressInfo, type Server, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseLine } from "@mods/kit";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import { protocol } from "./protocol.ts";

const source = join(import.meta.dirname, "../game-src/test");
const dir = mkdtempSync(join(tmpdir(), "ff7-link-"));
const TOKEN = "s3cret-token";

beforeAll(() => {
  execFileSync("cc", ["-std=gnu11", "-w", "-I", join(source, "windows"), "-o", join(dir, "link"), join(source, "link.c"), join(source, "../boosters.c")]);
}, 60_000);
afterAll(() => rmSync(dir, { recursive: true }));

const running: (() => void)[] = [];
afterEach(() => running.splice(0).forEach((stop) => stop()));

/** Stands for DroidDeck. Each connection is the list of lines it got. */
async function droidDeck(port = 0) {
  const connections: { lines: string[]; socket: Socket }[] = [];
  const server: Server = createServer((socket) => {
    const c = { lines: [] as string[], socket };
    connections.push(c);
    let rest = "";
    socket.on("error", () => {}).on("data", (d) => (c.lines.push(...(rest + d).split("\n")), (rest = c.lines.pop()!)));
  }).listen(port, "127.0.0.1");
  await once(server, "listening");
  const close = () => (connections.forEach((c) => c.socket.destroy()), server.close());
  running.push(close);
  return { connections, close, port: (server.address() as AddressInfo).port };
}

function game(port: number, { token = TOKEN as string | null, exe = "ff7_en.exe", entry = "40b6e0", checks = 10, ffnx = "" } = {}) {
  const env: NodeJS.ProcessEnv = { ...process.env, DROIDDECK_COMPANION_PORT: String(port) };
  delete env.DROIDDECK_COMPANION_TOKEN;
  if (ffnx) env.FFNX = ffnx;
  if (token) env.DROIDDECK_COMPANION_TOKEN = token;
  const child: ChildProcess = spawn(join(dir, "link"), [exe, entry, String(checks)], { env });
  running.push(() => child.kill("SIGKILL"));
  const run = { log: "", ended: once(child, "close") };
  child.stdout!.on("data", (d) => (run.log += d));
  return run;
}

type Line = { t: string; seq: number; session: string } & Record<string, unknown>;
const messages = (lines: string[]) => lines.slice(1).map((l) => JSON.parse(l) as Line);
const until = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 10 });

test("sends the token, then hello, then each topic when it changes, then only heartbeats", async () => {
  const deck = await droidDeck();
  const run = game(deck.port);
  await until(() => expect(deck.connections[0]?.lines.filter((l) => l.includes('"beat"')).length).toBeGreaterThan(1));
  const { lines } = deck.connections[0]!;
  expect(lines[0]).toBe(TOKEN);
  const got = messages(lines);
  expect(got.map((m) => m.t).filter((t) => t !== "beat")).toEqual(["hello", "mode", "party", "boosters", "party", "party"]);
  expect(got.filter((m) => m.t === "party").map((m) => m.gil)).toEqual([1, 2, 3]);
  expect(got.at(-1)!.t).toBe("beat");
  expect(new Set(got.map((m) => m.seq)).size).toBe(got.length);
  expect(new Set(got.map((m) => m.session)).size).toBe(1);
  const hello = parseLine(protocol, lines[1]!);
  // the file's name as the disk has it, and nothing about the one that is not there
  expect(hello).toMatchObject({ ok: true, data: { supported: true, checks: 10, files: { names: "ff7/workingdir/Data/lang-en/kernel/kernel2.bin" } } });
  expect((hello as { data: { files: object } }).data.files).not.toHaveProperty("menu");
  expect(run.log).not.toContain(TOKEN);
});

test("comes back after DroidDeck went away, with the token and the latest of each topic once", async () => {
  const first = await droidDeck();
  const run = game(first.port);
  await until(() => expect(first.connections[0]?.lines.join()).toContain('"gil":3'));
  first.close();
  await until(() => expect(run.log).toContain("not listening"));
  const again = await droidDeck(first.port);
  await until(() => expect(again.connections[0]?.lines.join()).toContain('"beat"'));
  const { lines } = again.connections[0]!;
  expect(lines[0]).toBe(TOKEN);
  const got = messages(lines);
  expect(got.slice(0, 5).map((m) => m.t)).toEqual(["hello", "mode", "party", "boosters", "beat"]);
  expect(got[2]).toMatchObject({ gil: 3, session: messages(first.connections[0]!.lines)[0]!.session });
});

test("a refused token is tried less and less often, and does not fill the log", async () => {
  const at: number[] = [];
  const server = createServer((socket) => {
    at.push(Date.now());
    socket.on("error", () => {}).once("data", () => socket.destroy());
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  running.push(() => server.close());
  const run = game((server.address() as AddressInfo).port);
  await vi.waitFor(() => expect(at.length).toBeGreaterThan(5), { timeout: 15_000, interval: 10 });
  expect(at[5]! - at[4]!).toBeGreaterThan(3 * (at[1]! - at[0]!));
  expect(run.log.match(/connected to DroidDeck/g)).toHaveLength(3);
  expect(run.log.match(/link closed/g)).toHaveLength(3);
  expect(run.log).toContain("keeps closing it at once");
}, 20_000);

test.each([
  ["another entry point", { entry: "401000", checks: 10 }],
  ["the code moved", { entry: "40b6e0", checks: 7 }],
])("says that the build is not supported, and nothing about the game: %s", async (_, exe) => {
  const deck = await droidDeck();
  game(deck.port, exe);
  await until(() => expect(deck.connections[0]?.lines.filter((l) => l.includes('"beat"')).length).toBeGreaterThan(1));
  const got = messages(deck.connections[0]!.lines);
  expect(got[0]).toMatchObject({ t: "hello", supported: false });
  expect(new Set(got.slice(1).map((m) => m.t))).toEqual(new Set(["beat"]));
});

test("without a token it stops and says so in the log", async () => {
  const deck = await droidDeck();
  const run = game(deck.port, { token: null });
  await run.ended;
  expect(run.log).toContain("token from DroidDeck: MISSING");
  expect(deck.connections).toEqual([]);
});

test("in another program from the same folder it does nothing at all", async () => {
  const deck = await droidDeck();
  const run = game(deck.port, { exe: "FF7_Launcher.exe" });
  await run.ended;
  expect(run.log).toBe("");
  expect(deck.connections).toEqual([]);
});

const command = (c: string, args: object) => `{"c":"${c}","v":1,"id":1,"args":${JSON.stringify(args)}}\n`;
const newest = (lines: string[], t: string) =>
  messages(lines)
    .filter((m) => m.t === t)
    .at(-1);

test("does what the page asks for, says what is on, and takes nothing else", async () => {
  const deck = await droidDeck();
  const run = game(deck.port, { ffnx: "yes" });
  const now = () => newest(deck.connections[0]!.lines, "boosters");
  await until(() =>
    expect(deck.connections[0] && now()).toMatchObject({
      state: "ok",
      speed: 1,
      on: ["voice"],
      can: ["speed", "calm", "attack", "voice", "film", "music", "reset"],
    }),
  );
  const { socket } = deck.connections[0]!;
  const line = command("speed", { times: 1.5 });
  socket.write(line.slice(0, 9));
  await new Promise((r) => setTimeout(r, 40));
  socket.write(line.slice(9) + command("boost", { name: "calm", on: true }));
  await until(() => expect(now()).toMatchObject({ speed: 1.5, on: ["calm", "voice"] }));
  socket.write("x".repeat(5000) + "\n" + command("speed", { times: 100 }) + command("hide", { parts: [] }) + command("press", { what: "film" }));
  await until(() => expect(run.log).toContain("keys: +^ +S -S -^"));
  expect(now()).toMatchObject({ speed: 1.5, on: ["calm", "voice"] });
  expect(run.log.match(/done: /g)).toHaveLength(3);
});

test("sends no key into another window", async () => {
  const deck = await droidDeck();
  const run = game(deck.port, { ffnx: "behind" });
  await until(() => expect(deck.connections[0] && newest(deck.connections[0].lines, "boosters")).toMatchObject({ can: ["speed", "calm", "attack", "voice"] }));
  deck.connections[0]!.socket.write(command("press", { what: "reset" }));
  await until(() => expect(run.log).toContain("not possible now"));
  expect(run.log).not.toContain("keys:");
});
