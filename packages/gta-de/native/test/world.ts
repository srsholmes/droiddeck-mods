// A made-up game for the tests of a helper: its memory, its program file and its pak, laid out as the mod's own
// game table (game-src/game.c) says. Use: `const g = await startGame(table, onTestFinished); g.run(world(table)...)`.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseLine } from "@mods/kit";
import { gtaProtocol } from "../../src/protocol.ts";

const native = join(import.meta.dirname, "..");
const BASE = 0x7ff612340000;
export const STAMP = 0x5eed1234;
const IMAGE = 0x7000000;

export interface Table {
  file: string;
  exePath: string;
  pak?: string;
  /** Address of each field in the test's program: the table's own. */
  place: Record<string, { code: string; disp: number; end: number; at: number }>;
  /** The numbers of the layout by name; NO is -1. */
  at: Record<string, number>;
}
/** Reads the table out of its C file, so test and helper can't disagree. */
export function readTable(file: string): Table {
  const c = readFileSync(file, "utf8");
  const text = (key: string) => new RegExp(`\\.${key} = "([^"]+)"`).exec(c)?.[1];
  const place = Object.fromEntries(
    [...c.matchAll(/\[(F_\w+)\] = \{ "([^"]+)", (\d+), (\d+), (0x[\dA-Fa-f]+|\d+) \}/g)].map((m, i) => [
      m[1]!,
      { code: m[2]!, disp: +m[3]!, end: +m[4]!, at: Number(m[5]) || 0x5000000 + i * 0x10000 },
    ]),
  );
  const at = Object.fromEntries([...c.matchAll(/\.(\w+) = (NO|0x[\dA-Fa-f]+|\d+)\b/g)].map((m) => [m[1]!, m[2] === "NO" ? -1 : Number(m[2])]));
  return { file, exePath: text("exe_path")!, pak: text("pak"), place, at };
}

/** A program file with every code pattern once, or as often as `times` says for a field in it. */
export function program(t: Table, times: Record<string, number> = {}): Buffer {
  const text = Buffer.alloc(0x20000, 0xcc);
  let p = 0x100;
  // As in a real program: fields that share their code get it once, and code that is part of another's lies in there.
  const codes = new Map<string, string[]>();
  for (const [field, { code }] of Object.entries(t.place)) codes.set(code, [...(codes.get(code) ?? []), field]);
  const put: { code: string; at: number }[] = [];
  const point = (fields: string[], q: number) => {
    for (const f of fields) {
      const { disp, end, at } = t.place[f]!;
      text.writeInt32LE(at - (0x1000 + q + end), q + disp);
    }
  };
  for (const [code, fields] of [...codes].sort(([a], [b]) => b.length - a.length)) {
    const asked = fields.map((f) => times[f]).find((n) => n !== undefined);
    const within = asked === undefined ? put.find((w) => w.code.includes(code)) : undefined;
    if (within) {
      point(fields, within.at + within.code.indexOf(code) / 3);
      continue;
    }
    for (let n = asked ?? 1; n--; p += 0x101) {
      text.set(
        code.split(" ").map((b) => (b.startsWith("?") ? 0x11 : parseInt(b, 16))),
        p,
      );
      point(fields, p);
      put.push({ code, at: p });
    }
  }
  const head = Buffer.alloc(0x400);
  head.write("MZ");
  head.writeUInt32LE(0x80, 0x3c);
  head.write("PE", 0x80);
  head.writeUInt16LE(2, 0x86);
  head.writeUInt32LE(STAMP, 0x88);
  head.writeUInt16LE(0xf0, 0x94);
  head.writeUInt32LE(IMAGE, 0x80 + 0x50);
  const section = (i: number, name: string, rva: number, size: number, from: number, flags: number) => {
    const s = 0x80 + 24 + 0xf0 + 40 * i;
    head.write(name, s);
    [size, rva, size, from].forEach((v, k) => head.writeUInt32LE(v, s + 8 + 4 * k));
    head.writeUInt32LE(flags, s + 36);
  };
  const rsrc = Buffer.alloc(0x200);
  [0xfeef04bd, 0x10000, 0x10000, ((113 << 16) >>> 0) | 21181].forEach((v, i) => rsrc.writeUInt32LE(v >>> 0, 0x40 + 4 * i));
  section(0, ".text", 0x1000, text.length, 0x400, 0x60000020);
  section(1, ".rsrc", 0x30000, rsrc.length, 0x400 + text.length, 0x40000040);
  return Buffer.concat([head, text, rsrc]);
}

type Vec = [number, number, number];
/** The game's memory. Every method can be called again to change it; send it with `run`. */
export class World {
  private parts = new Map<number, Buffer>();
  private next = 0x20000000;
  private car = 0;
  readonly ped = 0x30000000;
  constructor(
    readonly t: Table,
    stamp = STAMP,
  ) {
    const head = Buffer.alloc(0x100);
    head.write("MZ");
    head.writeUInt32LE(0x80, 0x3c);
    head.write("PE", 0x80);
    head.writeUInt32LE(stamp, 0x88);
    head.writeUInt32LE(IMAGE, 0xd0);
    this.parts.set(BASE, head);
    this.part(BASE + 0x80, 0x80).set(head.subarray(0x80));
    const { at } = t;
    this.global("F_PLAYERS", at.player_size! * 2 || 8);
    for (const f of ["F_FOCUS", "F_ON_MISSION", "F_TAG_COUNT"]) this.global(f, 4);
    for (const f of ["F_HOUR", "F_MINUTE", "F_DAY"]) this.global(f, 1); // single bytes, and they can be neighbours
    this.global("F_SCRIPT", 0x4000);
    this.global("F_RADAR", at.blip_count! * at.blip_size!);
    this.global("F_PICKUPS", at.pickup_count! * at.pickup_size!);
    if (t.place.F_TAGS) this.part(BASE + t.place.F_TAGS.at - 8, at.tag_max! * at.tag_size!);
    for (const f of ["F_PED_POOL", "F_VEHICLE_POOL", "F_OBJECT_POOL"]) this.global(f, 8);
  }
  part(at: number, size: number): Buffer {
    let b = this.parts.get(at);
    if (!b || b.length < size) this.parts.set(at, (b = Buffer.alloc(size)));
    return b;
  }
  /** Memory of a global, or a scrap buffer when this game's table does not have it. */
  global(field: string, size = 4): Buffer {
    const p = this.t.place[field];
    return p && size > 0 ? this.part(BASE + p.at, size) : Buffer.alloc(Math.max(size, 0x4000));
  }
  private entity(at: number, size: number, [x, y, z]: Vec, heading = 0): Buffer {
    const l = this.t.at;
    const e = this.part(at, size);
    let place = e;
    let [pos, forward] = [l.entity_pos!, l.entity_forward!];
    if (l.entity_matrix! >= 0) {
      place = this.part(at + 0x800000, 0x60);
      e.writeBigUInt64LE(BigInt(at + 0x800000), l.entity_matrix!);
      [pos, forward] = [l.matrix_pos!, l.matrix_forward!];
    }
    [x, y, z].forEach((v, i) => place.writeFloatLE(v, pos + 4 * i));
    if (forward >= 0) [Math.sin((heading * Math.PI) / 180), Math.cos((heading * Math.PI) / 180), 0].forEach((v, i) => place.writeFloatLE(v, forward + 4 * i));
    return e;
  }
  /** Puts the player in the world. Fields the table does not know are left alone. */
  player(p: {
    at: Vec;
    heading?: number;
    area?: number;
    health?: number;
    armour?: number;
    money?: number;
    wanted?: number;
    car?: { at: Vec; heading?: number; health: number };
    slot?: number;
    weapons?: [slot: number, type: number, clip: number, total: number][];
  }): this {
    const l = this.t.at;
    const e = this.entity(this.ped, 0xc00, p.at, p.heading);
    const info = this.global("F_PLAYERS");
    info.writeBigUInt64LE(BigInt(this.ped), l.player_ped!);
    if (l.entity_area! >= 0) e[l.entity_area!] = p.area ?? 0;
    if (l.ped_health! >= 0) e.writeFloatLE(p.health ?? 100, l.ped_health!);
    if (l.ped_armour! >= 0) e.writeFloatLE(p.armour ?? 0, l.ped_armour!);
    if (l.player_money! >= 0) info.writeInt32LE(p.money ?? 0, l.player_money!);
    if (l.player_wanted! >= 0) {
      info.writeBigUInt64LE(0x31000000n, l.player_wanted!);
      this.part(0x31000000 + l.wanted_stars!, 4).writeUInt8(p.wanted ?? 0, 0);
    }
    if (l.ped_wanted) {
      e.writeBigUInt64LE(0x31000000n, l.ped_wanted);
      this.part(0x31000000 + l.wanted_stars!, 4).writeUInt8(p.wanted ?? 0, 0);
    }
    if (l.ped_in_vehicle! >= 0) {
      this.car = p.car ? 0x32000000 : 0;
      e.writeUInt32LE(p.car ? l.in_vehicle_mask! : 0, l.ped_in_vehicle!);
      e.writeBigUInt64LE(BigInt(this.car), l.ped_vehicle!);
      if (p.car) this.entity(this.car, 0x1000, p.car.at, p.car.heading).writeFloatLE(p.car.health, l.vehicle_health!);
    }
    if (l.ped_weapons! >= 0) {
      if (l.ped_slot! >= 0) e.writeInt8(p.slot ?? 0, l.ped_slot!);
      for (const [slot, type, clip, total] of p.weapons ?? []) {
        const w = l.ped_weapons! + slot * l.weapon_size!;
        e.writeUInt32LE(type, w + l.weapon_type!);
        e.writeUInt32LE(clip, w + l.weapon_clip!);
        e.writeUInt32LE(total, w + l.weapon_total!);
      }
    }
    return this;
  }
  nobody(): this {
    this.global("F_PLAYERS").writeBigUInt64LE(0n, this.t.at.player_ped!);
    return this;
  }
  /** A number in the player's record. */
  record(offset: number, value: number, bytes: 1 | 4 = 4): this {
    this.global("F_PLAYERS").writeIntLE(value, offset, bytes);
    return this;
  }
  /** A number the program keeps by itself, such as F_JUMPS. */
  number(field: string, value: number): this {
    this.global(field, 4).writeInt32LE(value, 0);
    return this;
  }
  clock(h: number, m: number, day: number): this {
    this.global("F_HOUR", 1)[0] = h;
    this.global("F_MINUTE", 1)[0] = m;
    this.global("F_DAY", 1)[0] = day;
    return this;
  }
  mission(on: boolean): this {
    this.global("F_ON_MISSION").writeInt32LE(0x40, 0);
    this.global("F_SCRIPT").writeInt32LE(on ? 1 : 0, 0x40);
    return this;
  }
  script(offset: number, value: number): this {
    this.global("F_SCRIPT").writeInt32LE(value, offset);
    return this;
  }
  blip(i: number, b: { at?: Vec; icon?: number; type?: number; display?: number; colour?: number; waypoint?: boolean; handle?: number }): this {
    const l = this.t.at;
    const at = i * l.blip_size!;
    const r = this.global("F_RADAR");
    r.writeUInt32LE(b.colour ?? 0, at + l.blip_colour!);
    r.writeUInt32LE(b.handle ?? 0, at + l.blip_entity!);
    (b.at ?? [0, 0, 0]).forEach((v, k) => r.writeFloatLE(v, at + l.blip_pos! + 4 * k));
    r[at + l.blip_icon!] = b.icon ?? 0;
    if (l.blip_type) {
      r.writeInt32LE(b.type ?? 4, at + l.blip_type);
      r[at + l.blip_display!] = b.display ?? 2;
      r[at + l.blip_in_use!] = 1;
      r[at + l.blip_mark!] = b.waypoint ? 1 : 0;
      return this;
    }
    r[at + l.blip_flags!]! |= l.blip_used!;
    r[at + l.blip_kind!] = (b.display ?? 2) | ((b.type ?? 4) << 2) | (b.waypoint ? l.blip_waypoint! : 0);
    return this;
  }
  /** A person, vehicle or thing in its pool; gives the handle a blip uses. */
  pooled(pool: "F_PED_POOL" | "F_VEHICLE_POOL" | "F_OBJECT_POOL", i: number, at: Vec): number {
    const size = this.t.at[{ F_PED_POOL: "ped_size", F_VEHICLE_POOL: "vehicle_size", F_OBJECT_POOL: "object_size" }[pool]]!;
    const g = this.global(pool);
    let head = Number(g.readBigUInt64LE(0));
    if (!head) {
      g.writeBigUInt64LE(BigInt((head = this.next += 0x100000)), 0);
      const h = this.part(head, 24);
      h.writeBigUInt64LE(BigInt(head + 0x10000), 0);
      h.writeBigUInt64LE(BigInt(head + 0x1000), 8);
      h.writeUInt32LE(100, 16);
      this.part(head + 0x1000, 100);
    }
    this.part(head + 0x1000, 100)[i] = 5;
    this.entity(head + 0x10000 + i * size, 0x80, at);
    return (i << 8) | 5;
  }
  pickup(i: number, model: number, type: number, at: Vec, flags = 0): this {
    const l = this.t.at;
    const p = this.global("F_PICKUPS");
    const o = i * l.pickup_size!;
    if (l.pickup_spot) at.forEach((v, k) => p.writeFloatLE(v, o + l.pickup_spot! + 4 * k));
    else at.forEach((v, k) => p.writeInt16LE(v * 8, o + l.pickup_pos! + 2 * k));
    p.writeUInt16LE(model, o + l.pickup_model!);
    p[o + l.pickup_type!] = type;
    p[o + l.pickup_flags!] = flags;
    return this;
  }
  tag(i: number, at: Vec, alpha: number): this {
    const l = this.t.at;
    const t = this.part(BASE + this.t.place.F_TAGS!.at - 8, l.tag_max! * l.tag_size!);
    this.entity(0x33000000 + i * 0x100, 0x80, at);
    t.writeBigUInt64LE(BigInt(0x33000000 + i * 0x100), i * l.tag_size!);
    t[i * l.tag_size! + 8] = alpha;
    const count = this.global("F_TAG_COUNT");
    count.writeInt32LE(Math.max(count.readInt32LE(0), i + 1), 0);
    return this;
  }
  /** Makes a part of the memory unreadable. */
  lose(field: string): this {
    this.parts.delete(BASE + this.t.place[field]!.at);
    return this;
  }
  /** The same for the wall a tag is on. */
  loseTag(i: number): this {
    this.parts.delete(0x33000000 + i * 0x100);
    return this;
  }
  /** For the fake platform: address, size, bytes, one after the other. */
  file(): Buffer {
    return Buffer.concat(
      [...this.parts].flatMap(([at, b]) => {
        const h = Buffer.alloc(12);
        h.writeBigUInt64LE(BigInt(at), 0);
        h.writeUInt32LE(b.length, 8);
        return [h, b];
      }),
    );
  }
}

/** A pak with these files, stored without packing. */
export function pak(files: Record<string, Buffer>): Buffer {
  const parts: Buffer[] = [];
  const u32 = (...v: number[]) => Buffer.from(new Uint32Array(v).buffer);
  const u64 = (v: number) => Buffer.from(new BigUint64Array([BigInt(v)]).buffer);
  const str = (s: string) => Buffer.concat([u32(s.length + 1), Buffer.from(`${s}\0`, "latin1")]);
  const records: Buffer[] = [];
  const dirs = new Map<string, Buffer[]>();
  parts.push(Buffer.alloc(4096)); // no real pak is smaller
  let at = 4096;
  let r = 0;
  for (const [path, data] of Object.entries(files)) {
    const cut = path.lastIndexOf("/") + 1;
    dirs.set(path.slice(0, cut), [...(dirs.get(path.slice(0, cut)) ?? []), Buffer.concat([str(path.slice(cut)), u32(r)])]);
    records.push(Buffer.concat([u32(((1 << 31) | (1 << 30) | (1 << 29)) >>> 0), u32(at, data.length)]));
    r += 12;
    parts.push(Buffer.alloc(53), data);
    at += 53 + data.length;
  }
  const list = Buffer.concat([u32(dirs.size), ...[...dirs].flatMap(([d, f]) => [str(d), u32(f.length), ...f])]);
  const head = Buffer.concat([
    str("../../../"),
    u32(Object.keys(files).length),
    u64(7),
    u32(0),
    u32(1),
    u64(at),
    u64(list.length),
    Buffer.alloc(20),
    u32(r),
    ...records,
    u32(0),
  ]);
  const foot = Buffer.concat([
    Buffer.alloc(17),
    u32(0x5a6f12e1, 11),
    u64(at + list.length),
    u64(head.length),
    Buffer.alloc(20),
    Buffer.from("Oodle".padEnd(160, "\0")),
  ]);
  return Buffer.concat([...parts, list, head, foot]);
}

const built = new Map<string, string>();
/** Builds the helper for this machine, once per table. */
export function build(t: Table): string {
  let exe = built.get(t.file);
  if (!exe) {
    exe = join(mkdtempSync(join(tmpdir(), "gtade-")), "helper");
    const files = ["test/plat_fake.c", "reader.c", "assets.c", "find.c", "link.c", "text.c"].map((f) => join(native, f));
    execFileSync("cc", [
      "-std=gnu11",
      "-D_GNU_SOURCE",
      "-O1",
      "-Wall",
      "-Wextra", // as build.sh, so that a table it would refuse fails here
      "-Werror",
      "-Wno-format-truncation",
      "-fsanitize=address,undefined",
      "-fno-sanitize-recover=all",
      "-DSETTLE_MS=100u",
      "-DSLOW_WINDOW_MS=1000u",
      `-I${native}`,
      ...files,
      t.file,
      "-o",
      exe,
      "-lm",
      "-ldl",
    ]);
    built.set(t.file, exe);
  }
  return exe;
}

export type Running = Awaited<ReturnType<typeof startGame>>;
/** A helper of its own for every test, so they run side by side. */
export async function startGame(
  t: Table,
  onTestFinished: (fn: () => void) => void,
  { slowMs = 0, exe = program(t), files = {} as Record<string, Buffer>, again = false } = {},
) {
  const helper = build(t);
  const work = mkdtempSync(join(tmpdir(), "gtade-game-"));
  const put = (path: string, data: Buffer) => (
    mkdirSync(dirname(join(work, "game", path)), { recursive: true }),
    writeFileSync(join(work, "game", path), data)
  );
  put(t.exePath, exe);
  if (t.pak && Object.keys(files).length) put(t.pak, pak(files));
  const memory = join(work, "memory");
  mkdirSync(join(work, "own"));
  let socket: Socket | undefined;
  let log = "";
  const lines: string[] = [];
  const server = createServer((s) => {
    socket = s;
    let rest = "";
    s.setEncoding("utf8").on("data", (d) => {
      const parts = (rest + d).split("\n");
      rest = parts.pop()!;
      lines.push(...parts);
    });
    s.on("error", () => {});
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  const child = spawn(helper, [memory, join(work, "game"), join(work, "own"), String(port)], {
    env: { DROIDDECK_COMPANION_TOKEN: "secret", GTADE_SLOW_MS: String(slowMs), ...(again && { GTADE_AGAIN: "1" }) },
    stdio: ["ignore", "ignore", "pipe"],
  });
  child.stderr.on("data", (d) => (log += d));
  onTestFinished(() => {
    child.kill("SIGKILL");
    socket?.destroy();
    server.close();
    rmSync(work, { recursive: true, force: true });
  });
  return {
    lines,
    log: () => log,
    hangUp: () => socket!.destroy(),
    own: (name: string) => (existsSync(join(work, "own", name)) ? readFileSync(join(work, "own", name)) : undefined),
    /** The game runs with this in memory; calling again changes it, quit() ends it. */
    run(w: World) {
      writeFileSync(`${memory}.new`, w.file());
      renameSync(`${memory}.new`, memory);
    },
    quit: () => rmSync(memory),
    /** The newest message of a topic, checked against the protocol. */
    newest(topic: string): any {
      const line = [...lines].reverse().find((l) => l.includes(`"t":"${topic}"`));
      if (!line) return undefined;
      const parsed = parseLine(gtaProtocol, line);
      if (!parsed.ok) throw new Error(parsed.error);
      return parsed.data;
    },
  };
}
export async function until(check: () => void, ms = 8000) {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 40))) {
    try {
      return check();
    } catch (e) {
      if (Date.now() > end) throw e;
    }
  }
}
