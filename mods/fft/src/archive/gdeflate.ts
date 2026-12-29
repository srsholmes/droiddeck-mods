import { Bytes, need } from "./bytes.ts";

/**
 * GDeflate, the packing DirectStorage uses: Deflate cut into tiles of 64 KB, each with 32 bit streams
 * taking turns. Written after libdeflate's gdeflate_decompress (MIT, and Apache-2.0 for NVIDIA's part),
 * see NOTICES.md. Slower than the graphics card but ample for a few small files.
 */
const TILE = 65536;
const LANES = 32;
const MAX = 32 * 1024 * 1024;
const LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 3, 3, 3];
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 16, 16, 16];
const OFFSETS = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577, 32769, 49153,
];
const OFFSET_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** Looked up with the next bits: symbol * 16 + length of its code, 0 where no code leads. */
interface Codes {
  bits: number;
  table: Uint16Array;
}
function codes(lengths: Uint8Array): Codes {
  const counts = new Uint16Array(16);
  for (const n of lengths) if (n) counts[n]!++;
  let bits = 15;
  while (bits > 1 && !counts[bits]) bits--;
  const next = new Uint32Array(17);
  for (let n = 1; n <= 15; n++) next[n + 1] = (next[n]! + counts[n]!) << 1;
  need(next[16]! <= 65536, "its codes do not fit");
  const table = new Uint16Array(1 << bits);
  lengths.forEach((n, symbol) => {
    if (!n) return;
    let code = next[n]!++;
    let turned = 0;
    for (let i = 0; i < n; i++, code >>= 1) turned = (turned << 1) | (code & 1);
    for (let i = turned; i < table.length; i += 1 << n) table[i] = (symbol << 4) | n;
  });
  return { bits, table };
}

function fixedCodes(): [Codes, Codes] {
  const lengths = new Uint8Array(288);
  lengths.fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280);
  return [codes(lengths), codes(new Uint8Array(32).fill(5))];
}

/** Unpacks one tile into exactly `out`. */
function tile(packed: Bytes, out: Uint8Array) {
  const low = new Uint32Array(LANES);
  const high = new Uint32Array(LANES);
  const left = new Uint8Array(LANES);
  /* a match whose distance the lane reads on its next turn */
  const owedLength = new Uint32Array(LANES);
  const owedAt = new Uint32Array(LANES);
  let from = 0;
  let to = 0;
  let lane = 0;

  const refill = () => {
    const n = left[lane]!;
    if (n >= 32) return;
    /* the last words may be missing when nothing more is wanted from them */
    const word = from + 4 <= packed.size ? packed.u32(from) : 0;
    need(from <= packed.size + LANES * 8, "it ends too early");
    from += 4;
    low[lane] = n ? low[lane]! | (word << n) : word;
    high[lane] = n ? word >>> (32 - n) : 0;
    left[lane] = n + 32;
  };
  const turn = () => {
    refill();
    lane = (lane + 1) & 31;
  };
  const take = (n: number) => {
    if (!n) return 0;
    need(left[lane]! >= n, "it ends too early");
    const value = low[lane]! & ((1 << n) - 1);
    low[lane] = (low[lane]! >>> n) | (high[lane]! << (32 - n));
    high[lane]! >>>= n;
    left[lane]! -= n;
    return value;
  };
  const symbol = (c: Codes) => {
    const entry = c.table[low[lane]! & (c.table.length - 1)]!;
    need(entry, "a code leads nowhere");
    take(entry & 15);
    return entry >> 4;
  };
  const copy = (offsets: Codes) => {
    const s = symbol(offsets);
    const distance = OFFSETS[s]! + take(OFFSET_BITS[s]!);
    const at = owedAt[lane]!;
    need(distance <= at, "it points before its beginning");
    for (let i = at, end = at + owedLength[lane]!; i < end; i++) out[i] = out[i - distance]!;
    owedLength[lane] = 0;
  };

  for (let i = 0; i < LANES; i++) turn();
  for (let last = false; !last;) {
    lane = 0;
    last = take(1) === 1;
    const kind = take(2);
    refill();
    if (kind === 0) {
      const n = take(16);
      need(to + n <= out.length, "it is longer than it says");
      for (let i = 0; i < n; i++, turn()) out[to++] = take(8);
      continue;
    }
    need(kind !== 3, "a block of an unknown kind");
    let literals: Codes;
    let offsets: Codes;
    if (kind === 1) [literals, offsets] = fixedCodes();
    else {
      const [nLiterals, nOffsets, nPre] = [take(5) + 257, take(5) + 1, take(4) + 4];
      refill();
      const pre = new Uint8Array(19);
      for (let i = 0; i < nPre; i++, turn()) pre[ORDER[i]!] = take(3);
      const preCodes = codes(pre);
      lane = 0;
      const lengths = new Uint8Array(nLiterals + nOffsets);
      for (let i = 0; i < lengths.length; turn()) {
        const s = symbol(preCodes);
        if (s < 16) {
          lengths[i++] = s;
          continue;
        }
        need(s !== 16 || i, "its code lengths are wrong");
        const [value, n] = s === 16 ? [lengths[i - 1]!, 3 + take(2)] : [0, s === 17 ? 3 + take(3) : 11 + take(7)];
        lengths.fill(value, i, i + n);
        i += n;
      }
      [literals, offsets] = [codes(lengths.subarray(0, nLiterals)), codes(lengths.subarray(nLiterals))];
    }
    lane = 0;
    for (; ; turn()) {
      if (owedLength[lane]) {
        copy(offsets);
        continue;
      }
      const s = symbol(literals);
      if (s === 256) break;
      if (s < 256) {
        need(to < out.length, "it is longer than it says");
        out[to++] = s;
        continue;
      }
      const length = LENGTHS[s - 257]! + take(LENGTH_BITS[s - 257]!);
      need(to + length <= out.length, "it is longer than it says");
      [owedLength[lane], owedAt[lane]] = [length, to];
      to += length;
    }
    for (let i = 0; i < LANES; i++, turn()) if (owedLength[lane]) copy(offsets);
  }
  need(to === out.length, "it is shorter than it says");
}

/** Unpacks the first `want` bytes (whole tiles at a time, so a little more may come out) of `size`. */
export function gunpack(packed: Uint8Array, size: number, want = size): Uint8Array {
  const b = new Bytes(packed);
  need(size > 0 && size <= MAX, "its size is not believable");
  need(b.u8(0) === 4 && b.u8(1) === 0xfb, "it is not GDeflate");
  const tiles = b.u16(2);
  need(tiles === Math.ceil(size / TILE), "its tiles do not add up");
  const data = 8 + tiles * 4;
  const out = new Uint8Array(Math.min(size, Math.ceil(want / TILE) * TILE));
  for (let i = 0; i * TILE < out.length; i++) {
    /* the first number is the length of the last tile, the others say where a tile begins */
    const begin = i ? b.u32(8 + i * 4) : 0;
    const end = i + 1 < tiles ? b.u32(12 + i * 4) : begin + b.u32(8);
    need(end > begin, "its tiles are out of order");
    tile(new Bytes(b.slice(data + begin, end - begin)), out.subarray(i * TILE, Math.min((i + 1) * TILE, out.length)));
  }
  return out;
}
