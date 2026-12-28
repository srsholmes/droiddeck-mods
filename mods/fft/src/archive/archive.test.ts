import { crc32 } from "node:zlib";
import { expect, test } from "vitest";
import { until } from "@mods/cli/testing";
import { gunpack } from "./gdeflate.ts";
import { readNames } from "./nex.ts";
import { headSize, readIndex } from "./pack.ts";
import { PACKED } from "./packed.fake.ts";
import { open } from "./source.ts";
import { createArchives } from "./store.ts";
import { readFace } from "./tex.ts";

/* everything here is made up; the real archives were only compared on the author's machine */
const bytes = (s: string) => new Uint8Array(Buffer.from(s, "base64"));
const join = (parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts));

/** The frame around the tiles. */
function framed(tiles: Uint8Array[]) {
  const head = Buffer.alloc(8 + tiles.length * 4);
  head.writeUInt16LE(0xfb04, 0);
  head.writeUInt16LE(tiles.length, 2);
  let at = 0;
  tiles.forEach((t, i) => {
    head.writeUInt32LE(i ? at : tiles.at(-1)!.length, 8 + i * 4);
    at += t.length;
  });
  return join([head, ...tiles]);
}
const [long, short, noise] = PACKED.map(([size, crc, tiles]) => ({ size, crc, packed: framed(tiles.map(bytes)) })) as [any, any, any];

/** A tile of stored blocks: each of the 32 lanes gives a byte in turn. */
function stored(data: Uint8Array): Uint8Array {
  const lanes: number[][] = Array.from({ length: 32 }, () => []);
  const words: Buffer[] = [];
  const put = (lane: number, value: number, n: number) => {
    for (let i = 0; i < n; i++) lanes[lane]!.push((value >> i) & 1);
  };
  /* the reader fills a lane whenever fewer than 32 bits are left: replay that to put the words in order */
  const read = Array(32).fill(0);
  const have = Array(32).fill(0);
  const wants: number[] = [];
  const fill = (l: number) => have[l] - read[l] < 32 && (wants.push(l), (have[l] += 32));
  for (let l = 0; l < 32; l++) fill(l);
  const most = 40000; /* a block tells its length in 16 bits */
  for (let at = 0; at < data.length; at += most) {
    const part = data.subarray(at, at + most);
    (put(0, at + most >= data.length ? 1 : 0, 3), (read[0] += 3), fill(0));
    (put(0, part.length, 16), (read[0] += 16));
    part.forEach((b, i) => (put(i & 31, b, 8), (read[i & 31] += 8), fill(i & 31)));
  }
  const next = Array(32).fill(0);
  for (const l of wants) {
    let w = 0;
    for (let i = 0; i < 32; i++) w |= (lanes[l]![next[l]++] ?? 0) << i;
    const b = Buffer.alloc(4);
    b.writeInt32LE(w);
    words.push(b);
  }
  return join(words);
}
const pack = (data: Uint8Array) => framed(Array.from({ length: Math.ceil(data.length / 65536) }, (_, i) => stored(data.subarray(i * 65536, (i + 1) * 65536))));

test("GDeflate: what libdeflate packed comes back, tiles on their own too", () => {
  for (const { size, crc, packed } of [long, short, noise]) expect(crc32(gunpack(packed, size))).toBe(crc);
  expect(gunpack(long.packed, long.size, 100)).toEqual(gunpack(long.packed, long.size).subarray(0, 65536));
  const data = Uint8Array.from({ length: 1000 }, (_, i) => (i * 7) & 255);
  expect(gunpack(pack(data), 1000)).toEqual(data);
});
test("GDeflate: damage ends in an error, never in a hang or a crash", () => {
  expect(() => gunpack(long.packed, long.size + 1)).toThrow("shorter");
  expect(() => gunpack(long.packed, 2 ** 31)).toThrow("believable");
  expect(() => gunpack(long.packed.subarray(0, 900), long.size)).toThrow();
  let seed = 9;
  for (let i = 0; i < 300; i++) {
    const bad = long.packed.slice();
    for (let k = 0; k < 4; k++) bad[8 + ((seed = (seed * 48271) % 0x7fffffff) % (bad.length - 8))] ^= 1 << (seed & 7);
    try {
      gunpack(bad, long.size);
    } catch (e) {
      expect((e as Error).constructor.name).toBe("Broken");
    }
  }
});

const KEY = [0xe6, 0x12, 0xd6, 0x54, 0x9a, 0x8f, 0x4c, 0x53];
function hide(b: Buffer) {
  let from = 0;
  for (; b.length - from >= 8; from += 8) for (let i = 0; i < 8; i++) b[from + i]! ^= KEY[i]!;
  for (const n of [4, 2, 1]) if (b.length - from >= n) for (let i = 0; i < n; i++) b[from++]! ^= KEY[i]!;
}
/** An archive with hidden names. `together` packs the files as one chunk. */
function archive(folder: string, files: Record<string, Uint8Array>, together: boolean): Uint8Array {
  const names = Object.keys(files);
  const text = Buffer.from(names.join("\0") + "\0");
  const strings = 0x400 + names.length * 0x38;
  const chunk = strings + text.length;
  const size = chunk + 24;
  const head = Buffer.alloc(size);
  head.write("PACK");
  head.writeUInt32LE(size, 4);
  head.writeUInt32LE(names.length, 8);
  head[13] = 1;
  head.write(folder, 0x18);
  hide(head.subarray(0x18, 0x118));
  head.writeBigUInt64LE(BigInt(strings), 0x120);
  head.writeBigUInt64LE(BigInt(text.length), 0x128);
  const whole = join(Object.values(files));
  const packed = pack(whole);
  let [at, name] = [0, strings];
  for (const [i, n] of names.entries()) {
    const e = 0x400 + i * 0x38;
    head.writeUInt32LE(files[n]!.length, e);
    head[e + 4] = together ? 1 : 0;
    head[e + 5] = together ? 3 : 0;
    head.writeBigUInt64LE(BigInt(files[n]!.length), e + 8);
    head.writeBigUInt64LE(BigInt(together ? at : size + at), e + 16);
    head.writeBigUInt64LE(BigInt(chunk), e + 24);
    head.writeBigUInt64LE(BigInt(name), e + 32);
    [at, name] = [at + files[n]!.length, name + n.length + 1];
  }
  hide(text);
  text.copy(head, strings);
  head.writeBigUInt64LE(BigInt(size), chunk);
  head.writeUInt32LE(packed.length, chunk + 8);
  head.writeUInt32LE(whole.length, chunk + 12);
  return join([head, together ? packed : whole]);
}
function table(column: number, names: Record<number, string>): Uint8Array {
  const ids = Object.keys(names).map(Number);
  const row = 64;
  const b = Buffer.alloc(0x30 + ids.length * (8 + row));
  b.write("NXDF");
  b.writeUInt32LE(0x30, 0x20);
  b.writeUInt32LE(ids.length, 0x24);
  let texts = Buffer.alloc(0);
  ids.forEach((id, i) => {
    const entry = 0x30 + i * 8;
    const at = 0x30 + ids.length * 8 + i * row;
    b.writeUInt32LE(id, entry);
    b.writeUInt32LE(at - entry, entry + 4);
    for (const c of [column, column + 4]) b.writeInt32LE(b.length + texts.length - (at + column), at + c);
    texts = Buffer.concat([texts, Buffer.from(names[id] + "\0")]);
  });
  return join([b, texts]);
}
/** A portrait file whose every block is one colour of mode 6: a red of 2, all else 0. */
function face(): Uint8Array {
  const raw = new Uint8Array(223264);
  for (let i = 0; i < raw.length; i += 16) raw[i] = 0xc0;
  const head = Buffer.alloc(0x60);
  head.writeUInt16LE(520, 0x32);
  head.writeUInt16LE(388, 0x34);
  head.writeUInt32LE(0x60, 0x48);
  head.writeUInt32LE(raw.length, 0x50);
  return join([head, pack(raw)]);
}

const TEXTS = archive(
  "nxd",
  {
    "job.nxd": table(8, { 74: "Squire", 79: "White <i>Mage</i>" }),
    "item.nxd": table(4, { 1: "Dagger", 2: "" }),
    "ability.nxd": table(8, { 17: "Fira" }),
    "charaname.nxd": table(8, { 30: "Agrias" }),
    "other.nxd": new Uint8Array(9),
  },
  true,
);
const PICTURES = archive(
  "ui",
  {
    "ffto/common/face/texture/wldface_052_08_uitx.tex": face(),
    "ffto/common/face/texture/wldface_001_08_uitx.tex": new Uint8Array(300),
    "ffto/x.tex": new Uint8Array(5),
  },
  false,
);

test("the index: hidden names, files packed as one, files as they are", () => {
  const files = readIndex(TEXTS.slice(0, headSize(TEXTS)), (p) => p !== "nxd/other.nxd");
  expect([...files.keys()]).toEqual(["nxd/job.nxd", "nxd/item.nxd", "nxd/ability.nxd", "nxd/charaname.nxd"]);
  const item = files.get("nxd/item.nxd")!;
  expect(readNames("item", item.open(TEXTS.subarray(item.at, item.at + item.length)))).toEqual({ 1: "Dagger" });
  expect(() => readIndex(TEXTS.slice(0, 1100), () => true)).toThrow("cut off");
  expect(() => headSize(new Uint8Array(16))).toThrow("not a PACK");
  expect(() => readNames("job", new Uint8Array(99))).toThrow("not a table");
});
test("a portrait is cut out of its sheet", () => {
  const p = readFace(face());
  expect([p.width, p.height, p.rgba.length]).toEqual([128, 192, 128 * 192 * 4]);
  expect([...p.rgba.subarray(-4)]).toEqual([2, 0, 0, 0]);
  expect(() => readFace(face().slice(0, 5000))).toThrow();
});

/** DroidDeck's way of handing out files, with and without cutting. */
function server(cuts: boolean, file: Uint8Array) {
  const seen = { requests: 0 };
  const fetch = async (_: string, init?: RequestInit) => {
    seen.requests++;
    const range = /(\d+)-(\d+)/.exec((init?.headers as Record<string, string>)?.Range ?? "");
    const body = cuts && range ? file.slice(Number(range[1]), Number(range[2]) + 1) : file;
    let at = 0;
    return new Response(
      new ReadableStream({
        pull(c) {
          if (at >= body.length) return c.close();
          c.enqueue(body.slice(at, (at += 1000)));
        },
      }),
    );
  };
  return { seen, fetch };
}
for (const cuts of [true, false])
  test(`names and portraits arrive when the web view ${cuts ? "cuts parts out" : "only gives whole files"}`, async () => {
    const pictures = server(cuts, PICTURES);
    const archives = createArchives({
      open: (path) => open(path, (path.includes("0004") ? server(cuts, TEXTS) : pictures).fetch),
      paint: async (p) => `picture ${p.width}x${p.height}`,
    });
    archives.shelf.want("052_08");
    archives.start();
    archives.start();
    await until(() => expect(archives.get().steps).toEqual({ names: "ok", faces: "ok" }));
    expect(archives.get().names).toEqual({
      jobs: { 74: "Squire", 79: "White Mage" },
      items: { 1: "Dagger" },
      abilities: { 17: "Fira" },
      people: { 30: "Agrias" },
    });
    expect(archives.shelf.get("052_08")).toBe("picture 128x192");
    const before = pictures.seen.requests;
    archives.shelf.want("052_08"); // there already
    archives.shelf.want("200_08"); // the game has none
    archives.shelf.want("001_08"); // damaged: the others stay
    await until(() => expect(archives.shelf.failures()).toEqual(["001_08"]));
    expect(archives.shelf.get("200_08")).toBeUndefined();
    expect(pictures.seen.requests - before).toBe(cuts ? 1 : 0);
    expect(archives.get().steps.faces).toBe("ok");
    expect(archives.get().why).toContain("Portraits could not be read");
  });
test("what failed is tried again at the next start, and what is there is not read twice", async () => {
  let broken = true;
  const opened: string[] = [];
  const archives = createArchives({
    open: (path) => {
      opened.push(path);
      if (broken && path.includes("0008")) return Promise.reject(new Error("the link was lost"));
      return open(path, server(true, path.includes("0004") ? TEXTS : PICTURES).fetch);
    },
    paint: async () => "picture",
  });
  archives.shelf.want("052_08");
  archives.start();
  await until(() => expect(archives.get()).toMatchObject({ steps: { names: "ok", faces: "failed" }, why: "Portraits could not be read: the link was lost" }));
  broken = false;
  archives.start();
  archives.start();
  await until(() => expect(archives.get().steps).toEqual({ names: "ok", faces: "ok" }));
  expect(archives.get().why).toBeUndefined();
  expect(archives.shelf.get("052_08")).toBe("picture");
  expect(opened.map((p) => p.slice(-11))).toEqual(["0004.en.pac", "ed/0008.pac", "ed/0008.pac"]);
});
test("a damaged portrait is tried again at the next start, and one good one is enough to call it working", async () => {
  let broken = true;
  const archives = createArchives({
    open: (path) => open(path, server(true, path.includes("0004") ? TEXTS : PICTURES).fetch),
    paint: async () => (broken ? Promise.reject(new Error("no canvas")) : "picture"),
  });
  archives.shelf.want("052_08");
  archives.start();
  await until(() => expect(archives.get()).toMatchObject({ steps: { faces: "failed" }, why: "Portraits could not be read: no canvas" }));
  broken = false;
  archives.start();
  await until(() => expect(archives.get().steps.faces).toBe("ok"));
  expect(archives.get().why).toBeUndefined();
});
test("a file the game does not have does not keep the other one from being read", async () => {
  const archives = createArchives({ open: (path) => open(path, server(true, PICTURES).fetch), paint: async () => "picture" });
  archives.shelf.want("052_08");
  archives.start(["names"]);
  await until(() => expect(archives.get().steps).toEqual({ names: "failed", faces: "ok" }));
  expect(archives.get().why).toBe("English names could not be read: the game's file is not there");
});
test("without the files the page only says so", async () => {
  const archives = createArchives({ open: (path) => open(path, async () => new Response(null, { status: 404 })), paint: async () => "" });
  archives.shelf.want("001_08");
  archives.start();
  await until(() => expect(archives.get()).toMatchObject({ names: {}, steps: { names: "failed", faces: "failed" } }));
});
