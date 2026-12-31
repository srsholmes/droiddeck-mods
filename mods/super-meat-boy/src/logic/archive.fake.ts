/** A made-up gamedata.dat, for tests and for the preview (scripts/preview-files.ts). */
export function madeUpArchive(files: Record<string, string>): Uint8Array {
  const text = new TextEncoder();
  const names = Object.keys(files);
  const bodies = names.map((n) => text.encode(files[n]!));
  const folders = text.encode("Levels\0");
  const list = text.encode(names.map((n) => `${n}\0`).join(""));
  const start = 4 + 8 + 4 + 12 * names.length + 8 + folders.length + list.length;
  const out = new Uint8Array(start + bodies.reduce((n, b) => n + b.length, 0));
  const view = new DataView(out.buffer);
  let at = 0;
  const u32 = (n: number) => (view.setUint32(at, n, true), (at += 4));
  (u32(1), u32(0), u32(0), u32(names.length));
  let body = start;
  for (const b of bodies) (u32(body), u32(b.length), u32(0), out.set(b, body), (body += b.length));
  (u32(folders.length), u32(list.length));
  (out.set(folders, at), out.set(list, at + folders.length));
  return out;
}
