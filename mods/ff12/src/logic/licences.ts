import type { Board } from "../art/battle.ts";
import { bit, bytes } from "./bits.ts";

/** What the game asks before it sells a licence. After Cybranfox's LicenceRules.java (MIT), which follows the game's own code. */

/** From the game's table: what it costs, its type, its rule, and what it grants. */
export type Node = readonly number[];
export interface Member {
  id: number;
  joined: boolean;
  jobs: readonly number[];
  lp: number;
  licences: string;
}
export interface Build {
  members: readonly Member[];
  keys: string;
}

/** owned; buy: with the LP you have; dear: open, but too few LP; barred: next to an owned one, but a rule forbids it; closed: not reached yet. */
export type State = "owned" | "buy" | "dear" | "barred" | "closed";
export type Bar = "taken" | "three" | "esper" | "second" | "unknown";
export interface Square {
  x: number;
  y: number;
  node: number;
  state: State;
  /** Hidden until Hints is on or the story allows it, whatever is owned beside it. */
  kept?: boolean;
  /** Why, when barred. */
  bar: Bar | undefined;
  cost: number;
  /** A gambit slot that may only open later in the story; the game keeps that where it can't be read. */
  later: boolean;
}

const QUICKENINGS = 18;
const ESPERS = [18, 30] as const;
const SECOND_BOARD = 0x1e;
const SECOND_BOARD_KEY = 0x1f;
const GAMBIT_SLOTS = [266, 275] as const;
const isSlot = (n: number) => n >= GAMBIT_SLOTS[0] && n <= GAMBIT_SLOTS[1];

export function rules(build: Build, nodes: readonly Node[], who: number) {
  const everyone = build.members.map((m) => ({
    ...m,
    owned: bytes(m.licences),
  }));
  const me = everyone.find((m) => m.id === who);
  const keys = bytes(build.keys);
  const owns = (n: number) => !!me && bit(me.owned, n);
  const taken = (n: number) => everyone.some((m) => m.joined && bit(m.owned, n));
  const three = Array.from({ length: QUICKENINGS }, (_, n) => n).filter(owns).length >= 3;

  function bar(n: number): Bar | undefined {
    const [, type, rule] = nodes[n] ?? [];
    if (rule === 0) return type === SECOND_BOARD && !bit(keys, SECOND_BOARD_KEY) ? "second" : undefined;
    if (rule === 2) return three ? "three" : undefined;
    if ((rule === 1 || rule === 3) && taken(n)) return "taken";
    if (rule === 3) return n >= ESPERS[0] && n <= ESPERS[1] && bit(keys, n) ? undefined : "esper";
    return rule === 1 ? undefined : "unknown";
  }
  /** Who owns one of them has seen them open. */
  const open = everyone.some((m) => Array.from({ length: 10 }, (_, i) => GAMBIT_SLOTS[0] + i).some((n) => bit(m.owned, n)));

  /** Every square of a board that has a licence. */
  function squares(board: Board): Square[] {
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= board.width || y >= board.height ? undefined : board.squares[y * board.width + x]);
    return board.squares.flatMap((node, i): Square[] => {
      if (node === undefined) return [];
      const [x, y] = [i % board.width, Math.floor(i / board.width)];
      const cost = nodes[node]?.[0] ?? 0;
      const base = { x, y, node, cost, bar: undefined, later: isSlot(node) && !open };
      if (owns(node)) return [{ ...base, state: "owned" }];
      const near = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((n) => n !== undefined && owns(n));
      if (!near || !nodes[node]) return [{ ...base, state: "closed" }];
      const why = bar(node);
      if (why) return [{ ...base, state: "barred", bar: why }];
      return [{ ...base, state: cost <= me!.lp ? "buy" : "dear" }];
    });
  }
  return { squares };
}

/** How many different licences someone can buy now, over all their boards. */
export function buyable(build: Build, nodes: readonly Node[], boards: readonly (Board | undefined)[], who: number): number {
  const me = build.members.find((m) => m.id === who);
  if (!me) return 0;
  const { squares } = rules(build, nodes, who);
  const found = new Set<number>();
  for (const job of me.jobs) {
    const board = boards[job];
    if (board) for (const s of squares(board)) if (s.state === "buy" && !s.later) found.add(s.node);
  }
  return found.size;
}

export const KINDS = ["weapon", "armor", "accessory", "magick", "technick", "boost", "quickening", "esper", "other"] as const;
export type Kind = (typeof KINDS)[number];
/** What a licence is about, for its picture. */
export function kindOf(type: number | undefined): Kind {
  if (type === undefined) return "other";
  if (type >= 1 && type <= 3) return "weapon";
  if (type >= 4 && type <= 7) return "armor";
  if (type === 8) return "accessory";
  if (type >= 9 && type <= 13) return "magick";
  if (type === 14) return "technick";
  if (type >= 15 && type <= 18) return "boost";
  if (type === 19) return "quickening";
  if (type === 20) return "esper";
  return "other";
}

/** What stands to be bought, once each: affordable first, and the cheap before the dear. */
export function listed(squares: readonly Square[]): Square[] {
  const seen = new Set<number>();
  return squares
    .filter((s) => (s.state === "buy" || s.state === "dear") && !seen.has(s.node) && seen.add(s.node))
    .sort((a, b) => Number(a.state === "dear") - Number(b.state === "dear") || a.cost - b.cost);
}

/** Where a board lies in its window. Near (`px` a square) it opens around what is owned; without `px` all of it is shown. */
export function boardCorner(
  squares: readonly Square[],
  window: { width: number; height: number },
  px: number | undefined,
  middle: { x: number; y: number } | undefined,
): { scale: number; x: number; y: number } {
  const box = (all: readonly Square[]) => {
    const [xs, ys] = [all.map((s) => s.x), all.map((s) => s.y)];
    const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1];
    return { x0, y0, x1, y1 };
  };
  if (!squares.length) return { scale: px ?? 1, x: 0, y: 0 };
  const whole = box(squares);
  const scale = px ?? Math.min(window.width / (whole.x1 - whole.x0), window.height / (whole.y1 - whole.y0));
  const owned = squares.filter((s) => s.state === "owned");
  const start = box(owned.length ? owned : squares);
  const at = px === undefined ? undefined : middle;
  const from = px === undefined ? whole : start;
  const cx = at ? at.x + 0.5 : (from.x0 + from.x1) / 2;
  const cy = at ? at.y + 0.5 : (from.y0 + from.y1) / 2;
  /** Never past the edge; a board smaller than the window lies in its middle. */
  const along = (room: number, c: number, least: number, most: number) =>
    (most - least) * scale <= room ? room / 2 - ((least + most) / 2) * scale : Math.min(-least * scale, Math.max(room - most * scale, room / 2 - c * scale));
  return {
    scale,
    x: along(window.width, cx, whole.x0, whole.x1),
    y: along(window.height, cy, whole.y0, whole.y1),
  };
}
