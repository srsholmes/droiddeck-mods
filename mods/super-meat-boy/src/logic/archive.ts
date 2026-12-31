export interface Range {
  at: number;
  length: number;
}
/** Hands out parts of a file, each exactly as long as asked for. */
export type Read = (ranges: readonly Range[]) => Promise<Uint8Array[]>;

const need: (ok: boolean, why: string) => asserts ok = (ok, why) => {
  if (!ok) throw new Error(`gamedata.dat: ${why}`);
};
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Where the wanted files are inside the game's gamedata.dat. Names are compared without regard to case; one that is not there is left out. */
export async function findFiles(read: Read, wanted: readonly string[]): Promise<Map<string, Range>> {
  const part = async (at: number, length: number) => (await read([{ at, length }]))[0]!;
  const folders = view(await part(0, 4)).getUint32(0, true);
  need(folders > 0 && folders < 4096, "not the list of folders");
  const count = view(await part(4 + 8 * folders, 4)).getUint32(0, true);
  need(count > 0 && count < 100_000, "not the list of files");
  const tableAt = 8 + 8 * folders;
  const table = view(await part(tableAt, 12 * count + 8));
  const [folderNames, fileNames] = [table.getUint32(12 * count, true), table.getUint32(12 * count + 4, true)];
  need(folderNames < 1 << 20 && fileNames > 0 && fileNames < 1 << 24, "not the list of names");
  const names = new TextDecoder("latin1").decode(await part(tableAt + 12 * count + 8 + folderNames, fileNames)).split("\0");
  const places = new Map(
    names.slice(0, count).map((name, i) => [plain(name), { at: table.getUint32(12 * i, true), length: table.getUint32(12 * i + 4, true) }]),
  );
  return new Map(wanted.flatMap((name) => (places.has(plain(name)) ? [[name, places.get(plain(name))!] as const] : [])));
}
const plain = (name: string) => name.toLowerCase().replaceAll("\\", "/");
