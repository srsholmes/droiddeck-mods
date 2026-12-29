/** The game's rules for which picture a tile gets, from Content/Graphics/ForegroundTiles.xml and BackgroundTiles.xml. */
type Cell = readonly [number, number];
interface Rule {
  mask: string; // nine of 0, 1, x
  tiles: Cell[];
}
interface Kind {
  sheet: string;
  rules: Rule[];
  centre: Cell[];
  padding: Cell[];
  ignores: string;
}
export type Tiles = ReadonlyMap<string, Kind>;
/** The tile letter at an offset from the one being drawn. */
export type Look = (dx: number, dy: number) => string;

const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? "";

export function readTiles(xml: string): Tiles {
  const kinds = new Map<string, Kind>();
  const bodies = new Map<string, string>();
  for (const [, tag = "", body = ""] of xml.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<Tileset\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/Tileset>)/g)) {
    const id = attr(tag, "id");
    const kind: Kind = { sheet: `tilesets/${attr(tag, "path").toLowerCase()}`, rules: [], centre: [], padding: [], ignores: attr(tag, "ignores") };
    for (const source of [body, bodies.get(attr(tag, "copy")) ?? ""]) {
      for (const [set] of source.matchAll(/<set\b[^>]*>/g)) {
        const mask = attr(set, "mask");
        const tiles = attr(set, "tiles")
          .split(";")
          .filter(Boolean)
          .map((t) => t.split(",").map(Number) as [number, number]);
        if (mask === "center") kind.centre.push(...tiles);
        else if (mask === "padding") kind.padding.push(...tiles);
        else kind.rules.push({ mask: mask.toLowerCase().replaceAll("-", ""), tiles });
      }
    }
    const loose = (r: Rule) => [...r.mask].filter((c) => c === "x").length;
    kind.rules.sort((a, b) => loose(a) - loose(b)); // the strictest rule that fits wins
    bodies.set(id, body);
    kinds.set(id, kind);
  }
  return kinds;
}

const empty = (c: string) => c === "0" || c === "\0" || c === "";

/** @param dice 0 to 1, the same for the same tile each time. */
export function pickTile(tiles: Tiles, look: Look, dice: number): { sheet: string; cell: Cell } | null {
  const id = look(0, 0);
  const kind = empty(id) ? undefined : tiles.get(id);
  if (!kind) return null;
  const solid = (dx: number, dy: number) => {
    const c = look(dx, dy);
    return !empty(c) && (c === id || !(kind.ignores.includes("*") || kind.ignores.split(",").includes(c)));
  };
  let around = "";
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) around += solid(dx, dy) ? "1" : "0";
  let choice: Cell[] | undefined;
  if (around === "111111111") choice = solid(-2, 0) && solid(2, 0) && solid(0, -2) && solid(0, 2) ? kind.centre : kind.padding;
  else choice = kind.rules.find((r) => [...r.mask].every((c, i) => c === "x" || c === around[i]))?.tiles;
  const cell = choice?.[Math.min(choice.length - 1, Math.floor(dice * choice.length))];
  return cell ? { sheet: kind.sheet, cell } : null;
}
