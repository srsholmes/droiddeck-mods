/** Finds a file inside Valve's VPK archives. Format: developer.valvesoftware.com/wiki/VPK_(file_format). Written from that description. */
export interface VpkEntry {
  archive: number;
  offset: number;
  length: number;
  crc: number;
}

/** Entries whose path passes the filter. Files stored inside the index itself are left out; ours are not. */
export function readVpkIndex(buffer: ArrayBuffer, wanted: (path: string) => boolean): Map<string, VpkEntry> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  if (view.getUint32(0, true) !== 0x55aa1234) throw new Error("not a VPK index");
  const version = view.getUint32(4, true);
  if (version !== 1 && version !== 2) throw new Error(`VPK version ${version}`);
  let at = version === 2 ? 28 : 12;
  const end = at + view.getUint32(8, true);
  const text = () => {
    const stop = bytes.indexOf(0, at);
    if (stop < 0 || stop >= end) throw new Error("VPK index is cut off");
    let s = "";
    while (at < stop) s += String.fromCharCode(bytes[at++]!);
    at++;
    return s;
  };
  const out = new Map<string, VpkEntry>();
  for (let ext = text(); ext; ext = text())
    for (let dir = text(); dir; dir = text())
      for (let name = text(); name; name = text()) {
        const entry = {
          crc: view.getUint32(at, true),
          archive: view.getUint16(at + 6, true),
          offset: view.getUint32(at + 8, true),
          length: view.getUint32(at + 12, true),
        };
        const preload = view.getUint16(at + 4, true);
        at += 18 + preload;
        const path = `${dir === " " ? "" : `${dir}/`}${name}.${ext}`.toLowerCase();
        if (entry.archive !== 0x7fff && preload === 0 && wanted(path)) out.set(path, entry);
      }
  return out;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
