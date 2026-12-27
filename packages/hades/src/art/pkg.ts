// Reads textures out of a Supergiant ".pkg" file: 32 MiB LZ4 blocks that hold XNB texture atlases.
// Works in a worker, a page and Node. The file is streamed once; one packed and one plain block are kept.

/** Where one picture sits in its atlas, and how it was trimmed from its original size. */
export interface Sprite {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  left: number;
  top: number;
  /** Size before trimming and scaling. */
  ow: number;
  oh: number;
  /** Original pixels per stored pixel. */
  sx: number;
  sy: number;
  /** A smaller copy of a sprite with the same name. */
  mip: boolean;
}
export interface Atlas {
  name: string;
  subs: Sprite[];
}
interface TextureRecord {
  name: string;
  start: number;
  size: number;
}
interface Texture {
  bytes: Uint8Array;
  data: number;
  length: number;
  format: number;
  width: number;
  height: number;
}

const CHUNK = 0x2000000;

// ---------------------------------------------------------------- LZ4 block
// out may be shorter than the block: decoding stops when it is full.
export function lz4(src: Uint8Array, sEnd: number, out: Uint8Array): number {
  let s = 0,
    d = 0;
  const dEnd = out.length;
  while (s < sEnd) {
    const token = src[s++]!;
    let n = token >> 4,
      b;
    if (n === 15)
      do {
        b = src[s++]!;
        n += b;
      } while (b === 255);
    if (d + n > dEnd) n = dEnd - d;
    if (n > 32) out.set(src.subarray(s, s + n), d);
    else for (let i = 0; i < n; i++) out[d + i] = src[s + i]!;
    s += n;
    d += n;
    if (s >= sEnd || d >= dEnd) break;
    const off = src[s]! | (src[s + 1]! << 8);
    s += 2;
    if (!off || off > d) throw new Error("bad LZ4 data");
    n = token & 15;
    if (n === 15)
      do {
        b = src[s++]!;
        n += b;
      } while (b === 255);
    n += 4;
    if (d + n > dEnd) n = dEnd - d;
    let from = d - off;
    if (off >= n) {
      if (n > 48) out.copyWithin(d, from, from + n);
      else for (let i = 0; i < n; i++) out[d + i] = out[from + i]!;
      d += n;
    } else if (n > 64) {
      // Repeating pattern: copy what is there, doubling each time.
      let have = off,
        end = d + n;
      while (d < end) {
        const c = Math.min(have, end - d);
        out.copyWithin(d, from, from + c);
        d += c;
        have += c;
      }
    } else {
      const end = d + n;
      while (d < end) out[d++] = out[from++]!;
    }
  }
  return d;
}

// ---------------------------------------------------------------- package records
class Cursor {
  private v: DataView;
  constructor(
    private b: Uint8Array,
    public p: number,
    private end: number,
  ) {
    this.v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  }
  need(n: number) {
    if (n < 0 || this.p + n > this.end) throw new RangeError("record runs past its block");
  }
  u8() {
    this.need(1);
    return this.b[this.p++]!;
  }
  i32() {
    this.need(4);
    const x = this.v.getInt32(this.p);
    this.p += 4;
    return x;
  }
  i32le() {
    this.need(4);
    const x = this.v.getInt32(this.p, true);
    this.p += 4;
    return x;
  }
  f32() {
    this.need(4);
    const x = this.v.getFloat32(this.p);
    this.p += 4;
    return x;
  }
  str() {
    const n = this.u8();
    this.need(n);
    let s = "";
    for (let i = 0; i < n; i++) s += String.fromCharCode(this.b[this.p + i]!);
    this.p += n;
    return s;
  }
  v7() {
    let r = 0,
      k = 0,
      x;
    do {
      x = this.u8();
      r |= (x & 127) << k;
      k += 7;
    } while (x & 128);
    return r;
  }
}

function readAtlas(c: Cursor): Sprite[] {
  c.i32();
  let n = c.i32(),
    version = 0;
  if (n === 0x7fb1776b) {
    version = c.i32();
    n = c.i32();
  }
  const subs: Sprite[] = [];
  for (let i = 0; i < n; i++) {
    const s: Sprite = {
      name: c.str(),
      x: c.i32(),
      y: c.i32(),
      w: c.i32(),
      h: c.i32(),
      left: c.i32(),
      top: c.i32(),
      ow: c.i32(),
      oh: c.i32(),
      sx: c.f32(),
      sy: c.f32(),
      mip: false,
    };
    if (version > 0) {
      const f = c.u8();
      if (version > 1) s.mip = (f & 2) !== 0;
    }
    if (version > 2) {
      const h = c.i32();
      c.need(h * 8);
      c.p += h * 8;
    }
    subs.push(s);
  }
  return subs;
}

function readTexture(c: Cursor): TextureRecord {
  const name = c.str(),
    size = c.i32(),
    start = c.p;
  c.need(size);
  c.p += size;
  return { name, start, size };
}

// Walks one plain block. onTexture gets every texture record in it. Returns false after the end-of-file mark.
function walk(bytes: Uint8Array, pos: number, end: number, onAtlas?: (name: string, subs: Sprite[]) => void, onTexture?: (t: TextureRecord) => void): boolean {
  const c = new Cursor(bytes, pos, end);
  while (c.p < end) {
    const code = c.u8();
    if (code === 0xbe) return true;
    if (code === 0xff) return false;
    if (code === 0xad || code === 0xaa) {
      const t = readTexture(c);
      if (code === 0xad && onTexture) onTexture(t);
    } else if (code === 0xde) {
      const subs = readAtlas(c),
        ref = c.u8();
      if (ref === 0xdd) {
        const name = c.str();
        if (onAtlas) onAtlas(name, subs);
      } else {
        const t = readTexture(c);
        if (onAtlas) onAtlas(t.name, subs);
        if (onTexture) onTexture(t);
      }
    } else if (code === 0xee)
      c.str(); // include another package
    else throw new Error("unknown record 0x" + code.toString(16));
  }
  return true;
}

// ---------------------------------------------------------------- the manifest: which sprite is where
export function readManifest(bytes: Uint8Array): Atlas[] {
  const compressed = bytes[0]! === 0x20 || bytes[0]! === 0x40;
  if (bytes[0]! === 0x40) throw new Error("LZF packages are not supported");
  const atlases: Atlas[] = [];
  const add = (name: string, subs: Sprite[]) => atlases.push({ name, subs });
  if (!compressed) {
    walk(bytes, 4, bytes.length, add);
    return atlases;
  }
  let p = 4;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (p + 5 <= bytes.length) {
    const n = view.getInt32(p + 1);
    p += 5;
    const out = new Uint8Array(CHUNK),
      got = lz4(bytes.subarray(p, p + n), n, out);
    p += n;
    if (!walk(out, 0, got, add)) break;
  }
  return atlases;
}

// ---------------------------------------------------------------- block textures
const hex = (s: string) => Uint32Array.from(s.split(","), (x) => parseInt(x, 16));
// Which of 2 (1 bit per pixel) or 3 (2 bits per pixel) subsets each pixel belongs to.
const P2 = hex(
  "cccc,8888,eeee,ecc8,c880,feec,fec8,ec80,c800,ffec,fe80,e800,ffe8,ff00,fff0,f000,f710,8e,7100,8ce,8c,7310,3100,8cce,88c,3110,6666,366c,17e8,ff0,718e,399c,aaaa,f0f0,5a5a,33cc,3c3c,55aa,9696,a55a,73ce,13c8,324c,3bdc,6996,c33c,9966,660,272,4e4,4e40,2720,c936,936c,39c6,639c,9336,9cc6,817e,e718,ccf0,fcc,7744,ee22",
);
const P3 = hex(
  "aa685050,6a5a5040,5a5a4200,5450a0a8,a5a50000,a0a05050,5555a0a0,5a5a5050,aa550000,aa555500,aaaa5500,90909090,94949494,a4a4a4a4,a9a59450,2a0a4250,a5945040,a425054,a5a5a500,55a0a0a0,a8a85454,6a6a4040,a4a45000,1a1a0500,50a4a4,aaa59090,14696914,69691400,a08585a0,aa821414,50a4a450,6a5a0200,a9a58000,5090a0a8,a8a09050,24242424,aa5500,24924924,24499224,50a50a50,500aa550,aaaa4444,66660000,a5a0a5a0,50a050a0,69286928,44aaaa44,66666600,aa444444,54a854a8,95809580,96969600,a85454a8,80959580,aa141414,96960000,aaaa1414,a05050a0,a0a5a5a0,96000000,40804080,a9a8a9a8,aaaaaa44,2a4a5254",
);
const A2 = [
  15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 2, 8, 2, 2, 8, 8, 15, 2, 8, 2, 2, 8, 8, 2, 2, 15, 15, 6, 8, 2, 8, 15, 15, 2, 8, 2, 2, 2,
  15, 15, 6, 6, 2, 6, 8, 15, 15, 2, 2, 15, 15, 15, 15, 15, 2, 2, 15,
];
const A3a = [
  3, 3, 15, 15, 8, 3, 15, 15, 8, 8, 6, 6, 6, 5, 3, 3, 3, 3, 8, 15, 3, 3, 6, 10, 5, 8, 8, 6, 8, 5, 15, 15, 8, 15, 3, 5, 6, 10, 8, 15, 15, 3, 15, 5, 15, 15, 15,
  15, 3, 15, 5, 5, 5, 8, 5, 10, 5, 10, 8, 13, 15, 12, 3, 3,
];
const A3b = [
  15, 8, 8, 3, 15, 15, 3, 8, 15, 15, 15, 15, 15, 15, 15, 8, 15, 8, 15, 3, 15, 8, 15, 8, 3, 15, 6, 10, 15, 15, 10, 8, 15, 3, 15, 10, 10, 8, 9, 10, 6, 15, 8, 15,
  3, 6, 6, 8, 15, 3, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 3, 15, 15, 8,
];
const W: Record<number, number[]> = { 2: [0, 21, 43, 64], 3: [0, 9, 18, 27, 37, 46, 55, 64], 4: [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64] };
// subsets, partition bits, rotation bits, index selection bit, colour bits, alpha bits, endpoint p-bits, shared p-bits, index bits, second index bits
const MODES = [
  [3, 4, 0, 0, 4, 0, 1, 0, 3, 0],
  [2, 6, 0, 0, 6, 0, 0, 1, 3, 0],
  [3, 6, 0, 0, 5, 0, 0, 0, 2, 0],
  [2, 6, 0, 0, 7, 0, 1, 0, 2, 0],
  [1, 0, 2, 1, 5, 6, 0, 0, 2, 3],
  [1, 0, 2, 0, 7, 8, 0, 0, 2, 2],
  [1, 0, 0, 0, 7, 7, 1, 0, 4, 0],
  [2, 6, 0, 0, 5, 5, 1, 0, 2, 0],
];

let bitPos = 0;
const word = new Uint32Array(4);
function take(n: number): number {
  let r = 0,
    got = 0;
  while (got < n) {
    const i = bitPos >> 5,
      o = bitPos & 31,
      k = Math.min(n - got, 32 - o);
    r |= ((word[i]! >>> o) & (k === 32 ? -1 : (1 << k) - 1)) << got;
    got += k;
    bitPos += k;
  }
  return r;
}
const ep = [new Uint8Array(6), new Uint8Array(6), new Uint8Array(6), new Uint8Array(6)];
const ix = new Uint8Array(16),
  ia = new Uint8Array(16);

function bc7(src: Uint8Array, p: number, out: Uint8Array) {
  let mode = 0;
  while (mode < 8 && !(src[p]! & (1 << mode))) mode++;
  if (mode === 8) {
    out.fill(0);
    return;
  }
  for (let i = 0; i < 4; i++) word[i] = src[p + i * 4]! | (src[p + i * 4 + 1]! << 8) | (src[p + i * 4 + 2]! << 16) | (src[p + i * 4 + 3]! << 24);
  bitPos = mode + 1;
  const [ns, pb, rb, isb, cb, ab, epb, spb, ib, ib2] = MODES[mode]! as [number, number, number, number, number, number, number, number, number, number];
  const part = pb ? take(pb) : 0,
    rot = rb ? take(rb) : 0,
    sel = isb ? take(1) : 0,
    ne = ns * 2;
  for (let c = 0; c < 3; c++) for (let e = 0; e < ne; e++) ep[c]![e] = take(cb);
  for (let e = 0; e < ne; e++) ep[3]![e] = ab ? take(ab) : 255;
  let nc = cb,
    na = ab;
  if (epb || spb) {
    for (let e = 0; e < ne; e += 1) {
      const bit = epb ? take(1) : e & 1 ? -1 : take(1);
      if (bit === -1) continue;
      for (let k = e; k < (epb ? e + 1 : e + 2); k++) {
        for (let c = 0; c < 3; c++) ep[c]![k] = (ep[c]![k]! << 1) | bit;
        if (ab) ep[3]![k] = (ep[3]![k]! << 1) | bit;
      }
    }
    nc++;
    if (ab) na++;
  }
  for (let c = 0; c < 4; c++) {
    const n = c < 3 ? nc : na;
    if (!n) continue;
    for (let e = 0; e < ne; e++) {
      const x = ep[c]![e]! << (8 - n);
      ep[c]![e] = x | (x >> n);
    }
  }
  const pm = ns === 2 ? P2[part]! : ns === 3 ? P3[part]! : 0;
  const a1 = ns === 2 ? A2[part]! : ns === 3 ? A3a[part]! : -1,
    a2 = ns === 3 ? A3b[part]! : -1;
  for (let i = 0; i < 16; i++) ix[i] = take(i === 0 || i === a1 || i === a2 ? ib - 1 : ib);
  if (ib2) for (let i = 0; i < 16; i++) ia[i] = take(i === 0 ? ib2 - 1 : ib2);
  const wc = W[ib]!,
    wa = ib2 ? W[ib2]! : wc;
  for (let i = 0; i < 16; i++) {
    const s = (ns === 2 ? (pm >>> i) & 1 : ns === 3 ? (pm >>> (2 * i)) & 3 : 0) * 2;
    let w1 = wc[ix[i]!]!,
      w2 = ib2 ? wa[ia[i]!]! : w1;
    if (sel) {
      const t = w1;
      w1 = w2;
      w2 = t;
    }
    const o = i * 4;
    out[o] = (ep[0]![s]! * (64 - w1) + ep[0]![s + 1]! * w1 + 32) >> 6;
    out[o + 1] = (ep[1]![s]! * (64 - w1) + ep[1]![s + 1]! * w1 + 32) >> 6;
    out[o + 2] = (ep[2]![s]! * (64 - w1) + ep[2]![s + 1]! * w1 + 32) >> 6;
    out[o + 3] = (ep[3]![s]! * (64 - w2) + ep[3]![s + 1]! * w2 + 32) >> 6;
    if (rot) {
      const t = out[o + 3]!;
      out[o + 3] = out[o + rot - 1]!;
      out[o + rot - 1] = t;
    }
  }
}

const al = new Uint8Array(8),
  col = new Uint8Array(12);
function bc3(src: Uint8Array, p: number, out: Uint8Array) {
  const a0 = (al[0] = src[p]!),
    a1 = (al[1] = src[p + 1]!);
  if (a0 > a1) for (let i = 1; i < 7; i++) al[i + 1] = ((7 - i) * a0 + i * a1) / 7;
  else {
    for (let i = 1; i < 5; i++) al[i + 1] = ((5 - i) * a0 + i * a1) / 5;
    al[6] = 0;
    al[7] = 255;
  }
  const lo = src[p + 2]! | (src[p + 3]! << 8) | (src[p + 4]! << 16),
    hi = src[p + 5]! | (src[p + 6]! << 8) | (src[p + 7]! << 16);
  for (let k = 0; k < 2; k++) {
    const c = src[p + 8 + k * 2]! | (src[p + 9 + k * 2]! << 8),
      r = c >> 11,
      g = (c >> 5) & 63,
      b = c & 31;
    col[k * 3] = (r << 3) | (r >> 2);
    col[k * 3 + 1] = (g << 2) | (g >> 4);
    col[k * 3 + 2] = (b << 3) | (b >> 2);
  }
  for (let j = 0; j < 3; j++) {
    col[6 + j] = (2 * col[j]! + col[3 + j]!) / 3;
    col[9 + j] = (col[j]! + 2 * col[3 + j]!) / 3;
  }
  for (let i = 0; i < 16; i++) {
    const c = ((src[p + 12 + (i >> 2)]! >> ((i & 3) * 2)) & 3) * 3,
      o = i * 4;
    out[o] = col[c]!;
    out[o + 1] = col[c + 1]!;
    out[o + 2] = col[c + 2]!;
    out[o + 3] = al[((i < 8 ? lo : hi) >> ((i & 7) * 3)) & 7]!;
  }
}

// Only the blocks under the wanted rectangle are decoded.
function openTexture(bytes: Uint8Array, start: number, size: number): Texture {
  const c = new Cursor(bytes, start, start + size);
  if (String.fromCharCode(...bytes.subarray(start, start + 3)) !== "XNB") throw new Error("not an XNB texture");
  c.p += 4;
  const version = c.u8(),
    flags = c.u8();
  if (flags) throw new Error("compressed XNB is not supported");
  c.p += 4;
  if (version === 5) {
    for (let n = c.v7(); n > 0; n--) {
      const k = c.v7();
      c.need(k + 4);
      c.p += k + 4;
    }
    c.v7();
    c.v7();
  }
  const format = c.i32le(),
    width = c.i32le(),
    height = c.i32le();
  c.i32le();
  const length = c.i32le();
  c.need(length);
  return { bytes, data: c.p, length, format, width, height };
}

function crop(t: Texture, x: number, y: number, w: number, h: number): Uint8ClampedArray {
  if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > t.width || y + h > t.height || w * h > 5e7) throw new Error("sprite outside its atlas");
  const out = new Uint8ClampedArray(w * h * 4),
    src = t.bytes;
  if (t.format === 6 || t.format === 28) {
    const decode = t.format === 28 ? bc7 : bc3,
      across = (t.width + 3) >> 2,
      px = new Uint8Array(64);
    for (let by = y >> 2; by <= (y + h - 1) >> 2; by++)
      for (let bx = x >> 2; bx <= (x + w - 1) >> 2; bx++) {
        decode(src, t.data + (by * across + bx) * 16, px);
        const x0 = Math.max(x, bx * 4),
          x1 = Math.min(x + w, bx * 4 + 4),
          y0 = Math.max(y, by * 4),
          y1 = Math.min(y + h, by * 4 + 4);
        for (let yy = y0; yy < y1; yy++) {
          let i = ((yy & 3) * 4 + (x0 & 3)) * 4,
            o = ((yy - y) * w + x0 - x) * 4;
          for (let xx = x0; xx < x1; xx++, i += 4, o += 4) {
            out[o] = px[i]!;
            out[o + 1] = px[i + 1]!;
            out[o + 2] = px[i + 2]!;
            out[o + 3] = px[i + 3]!;
          }
        }
      }
    return out;
  }
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      const o = (yy * w + xx) * 4,
        i = (y + yy) * t.width + x + xx;
      if (t.format === 0) {
        const p = t.data + i * 4;
        out[o] = src[p + 2]!;
        out[o + 1] = src[p + 1]!;
        out[o + 2] = src[p]!;
        out[o + 3] = src[p + 3]!;
      } else if (t.format === 12) {
        out[o] = out[o + 1] = out[o + 2] = 255;
        out[o + 3] = src[t.data + i]!;
      } else throw new Error("texture format " + t.format);
    }
  return out;
}

// ---------------------------------------------------------------- one pass over a package
export interface ByteReader {
  read(): Promise<{ done: boolean; value?: Uint8Array | undefined }>;
}

/** Reads the package once and stops after the last wanted texture. onSprite is awaited, so little piles up. Returns the atlases it never met. */
export async function readPackage(
  reader: ByteReader,
  wanted: ReadonlyMap<string, Sprite[]>,
  onSprite: (sprite: Sprite, rgba: Uint8ClampedArray) => void | Promise<void>,
): Promise<string[]> {
  const left = new Set(wanted.keys());
  let head: Uint8Array | undefined,
    hp = 0;
  async function fill(target: Uint8Array, n: number): Promise<number> {
    let at = 0;
    while (at < n) {
      if (!head || hp >= head.length) {
        const r = await reader.read();
        if (r.done || !r.value) return at;
        head = r.value;
        hp = 0;
      }
      const k = Math.min(n - at, head.length - hp);
      target.set(head.subarray(hp, hp + k), at);
      hp += k;
      at += k;
    }
    return at;
  }
  const h4 = new Uint8Array(4),
    h5 = new Uint8Array(5);
  if ((await fill(h4, 4)) !== 4) throw new Error("empty package");
  if (h4[0]! !== 0x20 || h4[3]! !== 7) throw new Error("not an LZ4 version 7 package");
  let packed = new Uint8Array(0);
  const plain = new Uint8Array(CHUNK);
  while (left.size && (await fill(h5, 5)) === 5) {
    const n = new DataView(h5.buffer).getInt32(1);
    if (n <= 0 || n > CHUNK * 1.01) throw new Error("bad block size");
    if (packed.length < n) packed = new Uint8Array(Math.min((CHUNK * 1.01) | 0, Math.ceil(n * 1.1)));
    if ((await fill(packed, n)) !== n) throw new Error("package is cut short");
    const found: TextureRecord[] = [];
    const more = walk(plain, 0, lz4(packed, n, plain), undefined, (t) => {
      if (left.has(t.name)) found.push(t);
    });
    for (const t of found) {
      const texture = openTexture(plain, t.start, t.size);
      for (const s of wanted.get(t.name)!) await onSprite(s, crop(texture, s.x, s.y, s.w, s.h));
      left.delete(t.name);
    }
    if (!more) break;
  }
  return [...left];
}
