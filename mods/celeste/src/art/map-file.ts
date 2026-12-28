import { Reader } from "./reader.ts";

type Value = boolean | number | string;
interface Node {
  name: string;
  has: Record<string, Value>;
  in: Node[];
}
export interface Thing {
  name: string;
  /** In the room, game pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  has: Record<string, Value>;
}
export interface Decal {
  picture: string;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
}
export interface MapRoom {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rows of tile letters; "0" is empty and short rows go on empty. */
  solids: string[];
  back: string[];
  /** Hand-placed scenery tiles, by number. -1 is none. */
  frontScenery: number[][];
  backScenery: number[][];
  frontDecals: Decal[];
  backDecals: Decal[];
  things: Thing[];
}
/** One painted layer behind the rooms. */
export interface SkyLayer {
  picture: string;
  y: number;
  alpha: number;
  only: string;
  exclude: string;
}
export interface GameMap {
  rooms: Map<string, MapRoom>;
  sky: SkyLayer[];
  ground: string | undefined;
}

const num = (v: Value | undefined, other = 0) =>
  typeof v === "number" ? v : typeof v === "string" && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : other;
const str = (v: Value | undefined) => (v === undefined ? "" : String(v));
const lines = (v: Value | undefined) => (str(v) ? str(v).split(/\r\n|\n\r|\n|\r/) : []);

/** Content/Maps/*.bin, the way the game's BinaryPacker reads it. */
export function readMap(file: ArrayBuffer): GameMap {
  const r = new Reader(file);
  if (r.text() !== "CELESTE MAP") throw new Error("not a Celeste map");
  r.text();
  const names = Array.from({ length: r.i16() }, () => r.text());
  const word = () => names[r.i16()] ?? "";
  const value = (): Value => {
    const kind = r.u8();
    switch (kind) {
      case 0:
        return r.u8() !== 0;
      case 1:
        return r.u8();
      case 2:
        return r.i16();
      case 3:
        return r.i32();
      case 4:
        return r.f32();
      case 5:
        return word();
      case 6:
        return r.text();
      case 7: {
        const runs = r.take(r.i16());
        let text = "";
        for (let i = 0; i + 1 < runs.length; i += 2) text += String.fromCharCode(runs[i + 1]!).repeat(runs[i]!);
        return text;
      }
      default:
        throw new Error(`unknown kind of value ${kind}`);
    }
  };
  const node = (): Node => {
    const name = word();
    const has: Record<string, Value> = {};
    for (let n = r.u8(); n > 0; n--) has[word()] = value();
    return { name, has, in: Array.from({ length: r.i16() }, node) };
  };
  const root = node();
  const rooms = new Map<string, MapRoom>();
  for (const level of root.in.find((c) => c.name === "levels")?.in ?? []) {
    const room = toRoom(level);
    rooms.set(room.name, room);
  }
  const style = root.in.find((c) => c.name === "Style");
  return { rooms, sky: toSky(style?.in.find((c) => c.name === "Backgrounds")), ground: str(style?.has["color"]).replace("#", "") || undefined };
}

function toRoom(level: Node): MapRoom {
  const part = (name: string) => level.in.find((c) => c.name === name);
  const text = (name: string) => part(name)?.has["innerText"];
  const decals = (name: string): Decal[] =>
    (part(name)?.in ?? []).map((d) => ({
      picture: decalPicture(str(d.has["texture"])),
      x: num(d.has["x"]),
      y: num(d.has["y"]),
      scaleX: num(d.has["scaleX"], 1),
      scaleY: num(d.has["scaleY"], 1),
    }));
  const scenery = (name: string) => lines(text(name)).map((row) => row.split(",").map((cell) => (cell === "" ? -1 : Number(cell))));
  const h = num(level.has["height"]);
  return {
    name: str(level.has["name"]).slice(4), // "lvl_"
    x: num(level.has["x"]),
    y: num(level.has["y"]),
    w: num(level.has["width"]),
    h: h === 184 ? 180 : h,
    solids: lines(text("solids")),
    back: lines(text("bg")),
    frontScenery: scenery("fgtiles"),
    backScenery: scenery("bgtiles"),
    frontDecals: decals("fgdecals"),
    backDecals: decals("bgdecals"),
    things: (part("entities")?.in ?? []).map((e) => ({
      name: e.name,
      x: num(e.has["x"]),
      y: num(e.has["y"]),
      w: num(e.has["width"]),
      h: num(e.has["height"]),
      has: e.has,
    })),
  };
}

/** "1-forsakencity/flag00.png" as it is named in the sprite sheet; moving ones start at their first picture. */
function decalPicture(texture: string) {
  return `decals/${texture.replace(/\.png$/i, "")}`.replaceAll("\\", "/").toLowerCase();
}

function toSky(backgrounds: Node | undefined): SkyLayer[] {
  const layers: SkyLayer[] = [];
  const add = (layer: Node, group: Record<string, Value>) => {
    const has = { ...group, ...layer.has };
    // Layers that come and go with the story, or only add light, are left out.
    if (layer.name.toLowerCase() !== "parallax" || str(has["flag"]) || Number(has["dreaming"]) === 1 || str(has["blendmode"]) === "additive") return;
    const picture = str(has["texture"]).toLowerCase();
    if (!picture.startsWith("bgs/")) return;
    layers.push({
      picture,
      y: num(has["scrolly"]) === 0 ? num(has["y"]) : 0,
      alpha: num(has["alpha"], 1),
      only: str(has["only"]) || "*",
      exclude: str(has["exclude"]),
    });
  };
  for (const child of backgrounds?.in ?? []) {
    if (child.name === "apply") for (const inner of child.in) add(inner, child.has);
    else add(child, {});
  }
  return layers;
}

const fits = (list: string, room: string) =>
  list
    .split(",")
    .some((one) => (one.includes("*") ? new RegExp(`^${one.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`).test(room) : one === room));

/** The painted layers the game shows behind this room, farthest first. */
export function skyOf(map: GameMap, room: string): SkyLayer[] {
  return map.sky.filter((l) => fits(l.only, room) && !(l.exclude && fits(l.exclude, room)));
}
