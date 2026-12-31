import { edge } from "./follow.ts";

/** The game shows 424 x 240 pixels; in Encore and Mania Mode alike. */
export const SCREEN = { width: 424, height: 240 };
/** Side of a square that is either seen or not. */
export const CELL = 64;

/** The parts of an act that were on the game's screen, as squares. */
export class Seen {
  readonly columns: number;
  readonly rows: number;
  private readonly bits: Uint8Array;
  constructor(
    private readonly width: number,
    private readonly height: number,
    kept?: string,
  ) {
    this.columns = Math.ceil(width / CELL);
    this.rows = Math.ceil(height / CELL);
    this.bits = new Uint8Array(Math.ceil((this.columns * this.rows) / 8));
    this.add(kept);
  }
  /** Takes in what was stored. */
  add(kept: string | undefined) {
    const old = kept === undefined ? undefined : unpack(kept);
    if (old?.length === this.bits.length) old.forEach((byte, i) => (this.bits[i]! |= byte)); // another length: an act that was made anew
  }
  cell(column: number, row: number): boolean {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return false;
    const i = row * this.columns + column;
    return ((this.bits[i >> 3]! >> (i & 7)) & 1) === 1;
  }
  at = (x: number, y: number): boolean => this.cell(Math.floor(x / CELL), Math.floor(y / CELL));
  /** Takes in what the game shows around the player, whose view stops at the act's ends: every square with its middle on the screen. True when something is new. */
  look(x: number, y: number): boolean {
    const range = (middle: number, size: number, whole: number, count: number): [number, number] => {
      const from = edge(middle, size, whole);
      return [Math.max(0, Math.ceil(from / CELL - 0.5)), Math.min(count - 1, Math.floor((from + size) / CELL - 0.5))];
    };
    const [left, right] = range(x, SCREEN.width, this.width, this.columns);
    const [top, bottom] = range(y, SCREEN.height, this.height, this.rows);
    let fresh = false;
    for (let row = top; row <= bottom; row++)
      for (let column = left; column <= right; column++) {
        const i = row * this.columns + column;
        if ((this.bits[i >> 3]! >> (i & 7)) & 1) continue;
        this.bits[i >> 3]! |= 1 << (i & 7);
        fresh = true;
      }
    return fresh;
  }
  /** For the storage. */
  pack = (): string => btoa(String.fromCharCode(...this.bits));
}

function unpack(text: string): Uint8Array | undefined {
  try {
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  } catch {
    return undefined;
  }
}

/** What was stored: the squares of each act by its key. Anything else is left out. */
export const readSeen = (value: unknown): Record<string, string> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).filter((e): e is [string, string] => typeof e[1] === "string"))
    : undefined;
