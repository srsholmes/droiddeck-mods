import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { Bytes, fromBase64, unpackLzs } from "./bytes.ts";
import { ff7Text } from "./text.ts";

/** Finds a file in one of FF7's LGP archives. */
export function fromLgp(archive: Bytes, name: string): Bytes | undefined {
  const count = archive.u32(12);
  for (let i = 0; i < count; i++) {
    const entry = 16 + 27 * i;
    if (archive.ascii(entry, 20).toLowerCase() !== name) continue;
    const at = archive.u32(entry + 20);
    return archive.slice(at + 24, archive.u32(at + 20));
  }
  return undefined;
}

export interface Picture {
  width: number;
  height: number;
  pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** A TEX picture with a palette. Black is see-through, as in the menu. */
export function readTex(b: Bytes): Picture {
  const width = b.u32(0x3c);
  const height = b.u32(0x40);
  const colours = b.u32(0x58);
  if (b.u32(0x68) !== 1 || !colours || colours > 4096 || width * height > 1 << 22) throw new Error("not a picture with a palette");
  const start = 236 + 4 * colours;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const c = 236 + 4 * b.u8(start + i);
    const [blue, green, red] = [b.u8(c), b.u8(c + 1), b.u8(c + 2)];
    pixels.set([red, green, blue, red | green | blue ? 255 : 0], i * 4);
  }
  return { width, height, pixels };
}

/** Names from kernel2.bin, by number. */
export interface Names {
  attacks: string[];
  items: string[];
  weapons: string[];
  armour: string[];
  accessories: string[];
  materia: string[];
}

export function readNames(kernel2: Bytes): Names {
  const b = unpackLzs(kernel2);
  const tables: string[][] = [];
  for (let at = 0; at + 4 <= b.length; at += 4 + b.u32(at)) tables.push(readTable(b.slice(at + 4, b.u32(at))));
  if (tables.length < 16) throw new Error("kernel2.bin is not the one we know");
  return { attacks: tables[9]!, items: tables[10]!, weapons: tables[11]!, armour: tables[12]!, accessories: tables[13]!, materia: tables[14]! };
}

/** The same names as the game has them in memory, so those of a mod too. */
export function namesInUse(sent: TopicData<typeof protocol, "names">): Names {
  const table = (text: string) => readTable(new Bytes(fromBase64(text)));
  return {
    attacks: table(sent.attacks),
    items: table(sent.items),
    weapons: table(sent.weapons),
    armour: table(sent.armour),
    accessories: table(sent.accessories),
    materia: table(sent.materia),
  };
}

function readTable(b: Bytes): string[] {
  if (b.length < 2) return [];
  return Array.from({ length: b.u16(0) >> 1 }, (_, i) => {
    const out: number[] = [];
    for (let at = b.u16(2 * i); at < b.length && b.u8(at) !== 0xff; at++) {
      if (b.u8(at) !== 0xf9) {
        out.push(b.u8(at));
        continue;
      }
      // 0xF9: copy from earlier text
      const v = b.u8(++at);
      const from = at - 2 - (v & 63);
      for (let k = 0; k < (v >> 6) * 2 + 4 && b.u8(from + k) !== 0xff; k++) out.push(b.u8(from + k));
    }
    const line = new Bytes(Uint8Array.from(out));
    return ff7Text(line, 0, line.length);
  });
}

/** Items, weapons, armour and accessories share one row of numbers. */
export function itemName(names: Names | undefined, id: number): string | undefined {
  if (!names) return undefined;
  const name = id < 128 ? names.items[id] : id < 256 ? names.weapons[id - 128] : id < 288 ? names.armour[id - 256] : names.accessories[id - 288];
  return name || undefined;
}
