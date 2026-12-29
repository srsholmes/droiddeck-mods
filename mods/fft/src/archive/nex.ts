import { Bytes, need } from "./bytes.ts";

/** Names from one of the game's text tables. Row layouts are from fftivc-nex-layouts (MIT), see NOTICES.md. */
const NAME = {
  job: { column: 8 },
  item: { column: 4, single: 8 },
  ability: { column: 8 },
  charaname: { column: 8 },
} as const;
export type Table = keyof typeof NAME;

/** Marks for small capitals and the like do not belong into a list. */
const clean = (s: string) => s.replace(/<[^>]*>/g, "").trim();

export function readNames(table: Table, file: Uint8Array): Record<string, string> {
  const b = new Bytes(file);
  need(b.u32(0) === 0x4644584e, "it is not a table of the game");
  const [rows, n] = [b.u32(0x20), b.u32(0x24)];
  need(n <= 65536, "its size is not believable");
  const where: { column: number; single?: number } = NAME[table];
  const names: Record<string, string> = {};
  for (let i = 0; i < n; i++) {
    const at = rows + i * 8;
    /* a row says where it is counted from here, a text counted from the column of the name */
    const row = at + b.u32(at + 4);
    const text = (column: number) => clean(b.text(row + where.column + b.i32(row + column), 4096));
    const name = text(where.column) || (where.single === undefined ? "" : text(where.single));
    if (name) names[b.u32(at)] = name;
  }
  return names;
}
