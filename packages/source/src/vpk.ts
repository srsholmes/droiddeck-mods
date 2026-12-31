/** Finds files inside Valve's VPK archives. Format: developer.valvesoftware.com/wiki/VPK_(file_format). Written from that description. */
export interface VpkEntry {
  /** Number of the archive file, or "dir" when the bytes are in the index file itself. */
  archive: number | "dir";
  /** Where the bytes start in that file. */
  offset: number;
  /** How many of them are there. The file is `start` followed by these. */
  length: number;
  /** The first bytes of the file, when the index holds them. */
  start: Uint8Array;
  /** Checksum of the whole file. */
  crc: number;
}

/** Entries whose path passes the filter. Paths are lower case with forward slashes. Throws when it is no index. */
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
        const crc = view.getUint32(at, true);
        const early = view.getUint16(at + 4, true);
        const archive = view.getUint16(at + 6, true);
        const offset = view.getUint32(at + 8, true);
        const length = view.getUint32(at + 12, true);
        const start = at + 18;
        at = start + early;
        const path = `${dir === " " ? "" : `${dir}/`}${name}${ext === " " ? "" : `.${ext}`}`.toLowerCase();
        if (!wanted(path)) continue;
        const inside = archive === 0x7fff;
        out.set(path, { archive: inside ? "dir" : archive, offset: inside ? end + offset : offset, length, start: bytes.slice(start, at), crc });
      }
  return out;
}

/** The file that holds an entry's bytes: vpkFile("bms/bms_textures", entry) is "bms/bms_textures_003.vpk". */
export const vpkFile = (pack: string, { archive }: VpkEntry) => `${pack}_${archive === "dir" ? "dir" : String(archive).padStart(3, "0")}.vpk`;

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
