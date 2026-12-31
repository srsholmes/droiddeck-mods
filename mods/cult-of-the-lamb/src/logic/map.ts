import type { MapNode } from "../protocol.ts";

export interface Spot {
  node: MapNode;
  /** Number in the topic's list. */
  i: number;
  x: number;
  y: number;
}

/**
 * Places the crusade's map in a box: the way in at the bottom, the boss on top, as in the game. Layers get the same distance,
 * and at least `step`, and places beside each other at least `apart`, so that a finger hits one place. A map too big for that is larger than the
 * box and scrolls.
 */
export function layOut(
  nodes: readonly MapNode[],
  width: number,
  height: number,
  step: number,
  edge: number,
  apart = 50,
): { spots: Spot[]; width: number; height: number } {
  if (!nodes.length) return { spots: [], width, height };
  const layers = [...new Set(nodes.map((n) => n.y))].sort((a, b) => a - b);
  const full = Math.max(height, (layers.length - 1) * step + edge * 2);
  const xs = nodes.map((n) => n.at[0]);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  // One column stands in the middle, and a narrow map is not pulled apart to the edges.
  const beside = layers.flatMap((y) => {
    const row = nodes
      .filter((n) => n.y === y)
      .map((n) => n.at[0])
      .sort((a, b) => a - b);
    return row.slice(1).map((x, i) => x - row[i]!);
  });
  const closest = Math.min(...beside.filter((d) => d > 0.01));
  const scale = right > left ? Math.max(Math.min((width - edge * 2) / (right - left), 1.6 * step), beside.length ? apart / closest : 0) : 0;
  const wide = Math.max(width, (right - left) * scale + edge * 2);
  const gap = layers.length > 1 ? (full - edge * 2) / (layers.length - 1) : 0;
  return {
    width: wide,
    height: full,
    spots: nodes.map((node, i) => ({
      node,
      i,
      x: wide / 2 + (node.at[0] - (left + right) / 2) * scale,
      y: layers.length > 1 ? full - edge - layers.indexOf(node.y) * gap : full / 2,
    })),
  };
}

/** Whether the way between two places was walked: both ends were, one right after the other. */
export const walked = (from: MapNode, to: MapNode): boolean => from.state === "done" && (to.state === "done" || to.state === "here");
