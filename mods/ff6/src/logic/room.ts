/** Reads the game's map files (Tiled JSON) into what the page draws. */

const TILE = 16;
const FLIP_X = 0x80000000;
const FLIP_Y = 0x40000000;
const GID = 0x0fffffff;

export interface Sheet {
  first: number;
  image: string;
  columns: number;
}
export interface Chest {
  x: number;
  y: number;
  /** Treasure bit. */
  flag: number;
}
export interface Exit {
  x: number;
  y: number;
  map: number;
}
/** One map file often holds several separate rooms side by side; the game marks each with a frame. In tiles. */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface RoomMap {
  /** In tiles. */
  width: number;
  height: number;
  /** CSS colour behind the tiles. Missing when the map names none. */
  backdrop?: string;
  sheets: Sheet[];
  layers: number[][];
  chests: Chest[];
  exits: Exit[];
  frames: Frame[];
}

interface Layer {
  type?: string;
  visible?: boolean;
  data?: number[];
  layers?: Layer[];
  objects?: { x: number; y: number; width?: number; height?: number; gid?: number; properties?: { name: string; value: unknown }[] }[];
}

const flat = (layers: Layer[] = []): Layer[] => layers.flatMap((l) => (l.visible === false ? [] : [l, ...flat(l.layers)]));

const TYPE = { exit: 3, chest: 7, frame: 27 };

/** Chests of a room. Hidden items are left out: the game's data gives them no chest to open. */
export function readChests(entities: string): Chest[] {
  return objects(entities)
    .filter((o) => o.props.object_type === TYPE.chest && Number(o.props.link_object_id) > 0)
    .map((o) => ({ x: o.x, y: o.y, flag: Number(o.props.flag_id) }));
}

/**
 * The files with the chests of these rooms. One bundle can hold rooms of several places; a room without the files has no chests.
 * Next to the things always there, a room can have files the story puts in (ev_e_0001.json): all chests of the Narshe Mines are in those.
 */
export function chestFiles(paths: string[], rooms: string[]): string[] {
  const wanted = new Set(rooms.map((r) => r.toLowerCase()));
  return paths.filter((p) => {
    const [room, file] = p.toLowerCase().split("/").slice(-2);
    return wanted.has(room!) && /^(entity_default|ev_\w+)\.json$/.test(file ?? "");
  });
}

/** Chests of a room from all its files, each once: the story swaps what is in a chest, not its place or its bit. */
export function allChests(files: string[]): Chest[] {
  return [...new Map(files.flatMap(readChests).map((c) => [c.flag, c])).values()];
}

function objects(entities: string) {
  return flat((JSON.parse(entities) as Layer).layers).flatMap((l) =>
    (l.objects ?? []).map((o) => ({
      x: Math.floor(o.x / TILE),
      // Tiled counts from the lower edge for objects with a picture, from the upper edge for plain frames.
      y: o.gid ? Math.ceil(o.y / TILE) - 1 : Math.floor(o.y / TILE),
      w: Math.ceil((o.width ?? 0) / TILE),
      h: Math.ceil((o.height ?? 0) / TILE),
      props: Object.fromEntries((o.properties ?? []).map((p) => [p.name, p.value])),
    })),
  );
}

/** `story`: the files of things the story puts in, for their chests. */
export function readRoom(tilemap: string, entities: string, story: string[] = []): RoomMap {
  const t = JSON.parse(tilemap) as Layer & {
    width: number;
    height: number;
    tilesets: { firstgid: number; image: string; columns: number }[];
    properties?: { name: string; value: unknown }[];
  };
  const cells = t.width * t.height;
  if (!(cells > 0 && cells <= 1 << 18)) throw new Error("room size out of range");
  const argb = /^#[0-9a-f]{2}([0-9a-f]{6})$/i.exec(String(t.properties?.find((p) => p.name === "backdrop")?.value ?? ""));
  return {
    width: t.width,
    height: t.height,
    backdrop: argb ? `#${argb[1]}` : undefined,
    sheets: t.tilesets.map((s) => ({ first: s.firstgid, image: s.image, columns: s.columns })).sort((a, b) => b.first - a.first),
    layers: flat(t.layers).flatMap((l) => (l.type === "tilelayer" && l.data?.length === cells ? [l.data] : [])),
    chests: allChests([entities, ...story]),
    exits: objects(entities)
      .filter((o) => o.props.object_type === TYPE.exit && Number(o.props.map_id) > 0)
      .map((o) => ({ x: o.x, y: o.y, map: Number(o.props.map_id) })),
    frames: objects(entities)
      .filter((o) => o.props.object_type === TYPE.frame && o.w > 0 && o.h > 0)
      .map(({ x, y, w, h }) => ({ x, y, w, h })),
  };
}

/** The frame the player is in (the smallest, when they overlap), else the whole map file. */
export function frameAt(room: RoomMap, x?: number, y?: number): Frame {
  const whole = { x: 0, y: 0, w: room.width, h: room.height };
  if (x === undefined || y === undefined) return room.frames.length === 1 ? room.frames[0]! : whole;
  return room.frames.filter((f) => inside(f, { x, y })).sort((a, b) => a.w * a.h - b.w * b.h)[0] ?? whole;
}

export const inside = (f: Frame, p: { x: number; y: number }) => p.x >= f.x && p.y >= f.y && p.x < f.x + f.w && p.y < f.y + f.h;

export interface Tile {
  sheet: Sheet;
  /** Pixel position in the sheet. */
  sx: number;
  sy: number;
  flipX: boolean;
  flipY: boolean;
}

export function tile(room: RoomMap, value: number): Tile | undefined {
  const id = value & GID;
  const sheet = id ? room.sheets.find((s) => s.first <= id) : undefined;
  if (!sheet) return undefined;
  const at = id - sheet.first;
  return { sheet, sx: (at % sheet.columns) * TILE, sy: Math.floor(at / sheet.columns) * TILE, flipX: (value & FLIP_X) !== 0, flipY: (value & FLIP_Y) !== 0 };
}

/** Doors are often several tiles wide: one arrow for each run of neighbours leading to the same room. */
export function doors(exits: Exit[]): Exit[] {
  const seen = new Set<Exit>();
  return exits.flatMap((e) => {
    if (seen.has(e)) return [];
    const group = [e];
    seen.add(e);
    for (const g of group)
      for (const o of exits)
        if (!seen.has(o) && o.map === g.map && Math.abs(o.x - g.x) + Math.abs(o.y - g.y) === 1) {
          seen.add(o);
          group.push(o);
        }
    return [group[Math.floor(group.length / 2)]!];
  });
}

/**
 * The signs drawn on a room. Without `hints` only the chests the party has opened: a shut one, or a way out, can lie behind
 * a wall, and the data does not say so.
 */
export function signs(room: RoomMap, frame: Frame, isOpen: (flag: number) => boolean | undefined, hints: boolean) {
  const chests = room.chests.filter((c) => inside(frame, c)).map((c) => ({ x: c.x, y: c.y, open: isOpen(c.flag) }));
  return hints ? { chests, exits: doors(room.exits).filter((e) => inside(frame, e)) } : { chests: chests.filter((c) => c.open === true), exits: [] };
}

/** Part of the room to paint in one go: all of it, or for huge maps a window around the player, moved in steps. */
export function region(room: { width: number; height: number }, x: number, y: number, max = 128): Frame {
  const axis = (size: number, at: number) => {
    if (size <= max) return [0, size] as const;
    const step = max / 4;
    const start = Math.round((at - max / 2) / step) * step;
    return [Math.min(Math.max(start, 0), size - max), max] as const;
  };
  const [ax, w] = axis(room.width, x);
  const [ay, h] = axis(room.height, y);
  return { x: ax, y: ay, w, h };
}
