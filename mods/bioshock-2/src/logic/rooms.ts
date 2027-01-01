export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** A part of a level's map, as the map's file draws it. */
export interface Room extends Box {
  /** The `d` of an SVG path, on the map's own stage. */
  d: string;
}
/** The rooms of a map by their names in small letters: the level and its map write some names differently. */
export type Rooms = ReadonlyMap<string, Room>;

/** The box round a path of M, L and Q with absolute numbers. */
export function boxOf(d: string): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const numbers = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  for (let i = 0; i + 1 < numbers.length; i += 2) {
    const [x, y] = [numbers[i]!, numbers[i + 1]!];
    [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
  }
  return left > right ? { x: 0, y: 0, width: 0, height: 0 } : { x: left, y: top, width: right - left, height: bottom - top };
}

/** The room among the drawings of a name: the largest. A dot that the game never shows is there too. */
export function roomOf(drawings: readonly { d: string }[]): Room | undefined {
  const all = drawings.map(({ d }) => ({ d, ...boxOf(d) })).filter((r) => r.width > 4 && r.height > 4);
  return all.sort((a, b) => b.width * b.height - a.width * a.height)[0];
}

export interface Seen {
  id: string;
  floor: number;
}
export interface View {
  floors: number[];
  floor: number;
  rooms: (Room & { id: string; here: boolean; below: boolean })[];
  /** What is in view: all rooms seen, with some room around them. */
  box: Box;
}
const LEAST = 220;

/** The floor the player is on, drawn or not. */
export const floorOf = (seen: readonly Seen[], here: string | undefined): number | undefined =>
  here === undefined ? undefined : seen.find((s) => s.id.toLowerCase() === here.toLowerCase())?.floor;

/**
 * What to draw: the rooms where the player has been. Those of the chosen floor in front, the others faint behind them. The
 * floor is the one the player is on until they choose another. Undefined when the map knows none of the rooms.
 */
export function viewOf(rooms: Rooms, seen: readonly Seen[], here: string | undefined, chosen?: number): View | undefined {
  const known = seen.flatMap((s) => {
    const room = rooms.get(s.id.toLowerCase());
    return room ? [{ ...room, id: s.id, floor: s.floor, here: s.id.toLowerCase() === here?.toLowerCase() }] : [];
  });
  if (!known.length) return undefined;
  const floors = [...new Set(known.map((r) => r.floor))].sort((a, b) => a - b);
  const floor = chosen !== undefined && floors.includes(chosen) ? chosen : (known.find((r) => r.here)?.floor ?? floors[0]!);
  let [left, top] = [Math.min(...known.map((r) => r.x)), Math.min(...known.map((r) => r.y))];
  let [width, height] = [Math.max(...known.map((r) => r.x + r.width)) - left, Math.max(...known.map((r) => r.y + r.height)) - top];
  // the first rooms of a level must not fill the whole screen
  if (width < LEAST) [left, width] = [left - (LEAST - width) / 2, LEAST];
  if (height < LEAST) [top, height] = [top - (LEAST - height) / 2, LEAST];
  const order = (r: { floor: number; here: boolean }) => (r.floor === floor ? 1 : 0) + (r.here ? 2 : 0);
  return {
    floors,
    floor,
    box: { x: left, y: top, width, height },
    rooms: known.sort((a, b) => order(a) - order(b)).map(({ floor: f, ...r }) => ({ ...r, below: f !== floor })),
  };
}

/** The game's map files as they are written on the disk. The game can write a level another way while it runs, and the page must ask for the exact name. */
const WRITTEN = ["Abyss", "Eden", "Education", "Gallery", "Ghetto", "Gulag", "Prelude", "Prelude2", "Redlight", "WelcomeBack"];
/** The map's file: maps_Prelude2.swf for the level Prelude-2. */
export function mapFile(level: string): string {
  const plain = level.replaceAll("-", "");
  return `maps_${WRITTEN.find((name) => name.toLowerCase() === plain.toLowerCase()) ?? plain}.swf`;
}
