/** The game's own words and lists: names of items, treasures, fiends and what Scan says about them. */

/** The game's letters. Colours and pictures inside a text are skipped; its line breaks become spaces, the page breaks lines itself. */
export function readText(bytes: Uint8Array, at: number): string {
  let out = "";
  for (; at < bytes.length && bytes[at]; at++) {
    const c = bytes[at]!;
    if (c >= 0x30 && c <= 0x39) out += String.fromCharCode(c);
    else if (c >= 0x3a && c <= 0x4f) out += ' !"#$%&’()*+,-./:;<=>?'[c - 0x3a];
    else if (c >= 0x50 && c <= 0x69) out += String.fromCharCode(c - 0x50 + 65);
    else if (c >= 0x70 && c <= 0x89) out += String.fromCharCode(c - 0x70 + 97);
    else if (c === 0x03) out += " ";
    else if (c >= 0x07 && c <= 0x2f) at++;
  }
  return out.replace(/ +/g, " ").trim();
}

/** Every table starts with 20 bytes about itself. */
const ROWS = 0x14;

/** A table of rows that point at texts behind them. */
function table(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const first = view.getUint16(8, true);
  const size = view.getUint16(12, true);
  const words = ROWS + view.getUint16(14, true);
  return Array.from({ length: view.getUint16(10, true) - first + 1 }, (_, i) => {
    const row = ROWS + i * size;
    return {
      id: first + i,
      text: (at: number) => readText(bytes, words + view.getUint16(row + at, true)),
      byte: (at: number) => bytes[row + at]!,
      u32: (at: number) => view.getUint32(row + at, true),
    };
  });
}

export interface Fiend {
  id: number;
  name: string;
  maxHp: number;
  /** What Scan says, or Sensor where Scan has nothing. */
  advice?: string;
  /** What Sensor alone says. Missing for the immune and where the table has nothing; "" when rows alike differ. */
  sensor?: string;
}
export interface Prize {
  text: string;
  /** Number of the picture on the game's sheet of icons. */
  icon?: number;
}
export interface Tables {
  fiends: Fiend[];
  /** What a row of the treasure table gives. */
  prize(id: number): Prize | undefined;
}

export interface TableFiles {
  item: Uint8Array;
  key: Uint8Array;
  monsters: Uint8Array[];
  treasure: Uint8Array;
  find: Uint8Array;
}

const OWNERS = ["Tidus", "Yuna", "Auron", "Kimahri", "Wakka", "Lulu", "Rikku"];
const NOTHING = /^(-*|Scan not available\.|Immune to sensors\.)$/;

export function readTables(files: TableFiles): Tables {
  const items = table(files.item);
  const keys = table(files.key);
  const fiends = files.monsters.flatMap(table).map((row): Fiend => {
    const [scan, sensor] = [row.text(12), row.text(4)].map((s) => (NOTHING.test(s) ? undefined : s));
    const advice = scan ?? sensor;
    return { id: row.id, name: row.text(0), maxHp: row.u32(20), ...(advice && { advice }), ...(sensor && { sensor }) };
  });
  return {
    fiends,
    prize(id) {
      const row = files.treasure.subarray(ROWS + 4 * id, ROWS + 4 * id + 4);
      if (row.length < 4) return undefined;
      const [kind, count, low, high] = row as unknown as [number, number, number, number];
      const what = (low | (high << 8)) & 0xfff;
      if (kind === 0) return count === 0 ? undefined : { text: `${(count * 100).toLocaleString("en")} gil` };
      if (kind === 2) {
        const item = items[what];
        return item && { text: count > 1 ? `${count} ${item.text(0)}` : item.text(0), icon: item.byte(0x14) };
      }
      if (kind === 5) {
        const gear = files.find.subarray(ROWS + 16 * what, ROWS + 16 * what + 16);
        const owner = OWNERS[gear[1] ?? 9];
        if (!owner) return undefined;
        const armor = (gear[2]! & 1) === 1;
        return { text: `${armor ? "Armor" : "Weapon"} for ${owner}` };
      }
      const key = kind === 10 && keys[what];
      return key ? { text: key.text(0) } : undefined;
    },
  };
}

/** The helper sends the game's apostrophe straight, readText makes it curly. */
const plain = (s: string) => s.replaceAll("’", "'");

/**
 * The row for an enemy met in battle. Names repeat, so health decides; without a match nothing is said about it.
 * Some rows share both (two kinds of Warrior Monk): when their advice differs, none is given rather than the wrong one.
 */
export function findFiend(tables: Tables | undefined, name: string | undefined, maxHp: number): Fiend | undefined {
  const same = tables?.fiends.filter((f) => name && plain(f.name) === plain(name)) ?? [];
  const alike = same.filter((f) => f.maxHp === maxHp);
  const first = alike[0] ?? (same.length === 1 ? same[0] : undefined);
  if (!first || alike.length < 2) return first;
  const told = new Set(alike.flatMap((f) => f.advice ?? []));
  const sensed = new Set(alike.map((f) => f.sensor));
  const { advice: _, sensor: __, ...rest } = first;
  return {
    ...rest,
    ...(told.size === 1 && { advice: [...told][0]! }),
    // One of them may be immune: then Sensor is not known to work.
    ...(!sensed.has(undefined) && { sensor: sensed.size === 1 ? first.sensor! : "" }),
  };
}
