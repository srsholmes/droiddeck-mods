import { type Bits, type Box, type Matrix, readBox, readMatrix, STILL, times } from "./bits.ts";

export type Fill = { kind: "colour"; colour: string } | { kind: "picture"; id: number; matrix: Matrix };
/** One colour of a drawing and all the areas it fills, as the `d` of an SVG path (even-odd). */
export interface Painted {
  colour: string;
  d: string;
}
export interface Shape {
  box: Box;
  fills: Fill[];
  painted(matrix?: Matrix): Painted[];
}

const colour = (r: Bits, alpha: boolean) => {
  const [red, green, blue, a] = [r.u8(), r.u8(), r.u8(), alpha ? r.u8() : 255];
  return a === 255 ? `rgb(${red} ${green} ${blue})` : `rgb(${red} ${green} ${blue} / ${Math.round((a / 255) * 100)}%)`;
};
const count = (r: Bits) => {
  const n = r.u8();
  return n === 255 ? r.u16() : n;
};
function readFills(r: Bits, alpha: boolean): Fill[] {
  return Array.from({ length: count(r) }, (): Fill => {
    const kind = r.u8();
    if (kind === 0) return { kind: "colour", colour: colour(r, alpha) };
    if (kind >= 0x40 && kind <= 0x43) return { kind: "picture", id: r.u16(), matrix: readMatrix(r) };
    if (kind !== 0x10 && kind !== 0x12) throw new Error(`an unknown filling, ${kind}`);
    readMatrix(r); // a gradient is painted in its first colour
    const colours = Array.from({ length: r.u8() & 15 }, () => (r.u8(), colour(r, alpha)));
    return { kind: "colour", colour: colours[0] ?? "transparent" };
  });
}
function skipLines(r: Bits, alpha: boolean) {
  for (let i = count(r); i > 0; i--) (r.u16(), colour(r, alpha));
}

interface Edge {
  from: readonly [number, number];
  bend?: readonly [number, number];
  to: readonly [number, number];
}

/** The edges of a drawing, each with the number of the filling left and right of it. Also the outline of a letter. */
export function readEdges(r: Bits, styles?: { fills: Fill[]; alpha: boolean }): Map<number, Edge[]> {
  const areas = new Map<number, Edge[]>();
  let [nFill, nLine] = [r.u(4), r.u(4)];
  let [x, y, left, right, base] = [0, 0, 0, 0, 0];
  const add = (side: number, e: Edge) => {
    if (!side) return;
    const area = areas.get(base + side - 1);
    if (area) area.push(e);
    else areas.set(base + side - 1, [e]);
  };
  for (;;) {
    if (r.u(1)) {
      const from = [x, y] as const;
      let bend: Edge["bend"];
      if (r.u(1)) {
        const n = r.u(4) + 2;
        if (r.u(1)) [x, y] = [x + r.i(n), y + r.i(n)];
        else if (r.u(1)) y += r.i(n);
        else x += r.i(n);
      } else {
        const n = r.u(4) + 2;
        bend = [x + r.i(n), y + r.i(n)];
        [x, y] = [bend[0] + r.i(n), bend[1] + r.i(n)];
      }
      const to = [x, y] as const;
      add(left, { from: to, bend, to: from });
      add(right, { from, bend, to });
      continue;
    }
    const flags = r.u(5);
    if (!flags) break;
    if (flags & 1) {
      const n = r.u(5);
      [x, y] = [r.i(n), r.i(n)];
    }
    if (flags & 2) left = r.u(nFill);
    if (flags & 4) right = r.u(nFill);
    if (flags & 8) r.u(nLine);
    if (flags & 16) {
      if (!styles) throw new Error("a letter with colours");
      base = styles.fills.length;
      styles.fills.push(...readFills(r, styles.alpha));
      skipLines(r, styles.alpha);
      r.align();
      [nFill, nLine, left, right] = [r.u(4), r.u(4), 0, 0];
    }
  }
  return areas;
}

/** Puts the edges of an area one after the other, so that they go round it. */
export function rounds(edges: readonly Edge[]): Edge[][] {
  const starts = new Map<string, Edge[]>();
  const key = ([x, y]: Edge["from"]) => `${x},${y}`;
  for (const e of edges) starts.set(key(e.from), [...(starts.get(key(e.from)) ?? []), e]);
  const out: Edge[][] = [];
  for (const first of edges) {
    const round: Edge[] = [];
    let at = key(first.from);
    for (let next = starts.get(at)?.pop(); next; next = starts.get(at)?.pop()) {
      round.push(next);
      at = key(next.to);
    }
    if (round.length) out.push(round);
  }
  return out;
}

export function readShape(r: Bits, tag: number): Shape {
  const alpha = tag === 32;
  const box = readBox(r);
  const fills = readFills(r, alpha);
  skipLines(r, alpha);
  r.align();
  const areas = readEdges(r, { fills, alpha });
  return {
    box,
    fills,
    painted(matrix = STILL) {
      // Flash counts in twentieths of a point
      const at = ([px, py]: Edge["from"]) => {
        const [, , , , x, y] = times(matrix, [1, 0, 0, 1, px, py]);
        return `${Math.round(x / 2) / 10} ${Math.round(y / 2) / 10}`;
      };
      const out: Painted[] = [];
      for (const [i, edges] of [...areas].sort(([a], [b]) => a - b)) {
        const fill = fills[i];
        if (fill?.kind !== "colour") continue;
        const d = rounds(edges).map((round) => `M${at(round[0]!.from)}${round.map((e) => (e.bend ? `Q${at(e.bend)} ${at(e.to)}` : `L${at(e.to)}`)).join("")}Z`);
        out.push({ colour: fill.colour, d: d.join("") });
      }
      return out;
    },
  };
}
