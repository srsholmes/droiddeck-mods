import type { Thing } from "../protocol.ts";

const ORDER: readonly Thing["kind"][] = ["money", "material", "food", "seed", "gift", "other"];

/** The stores shelf by shelf, in the game's order on each, without empty shelves. */
export const shelves = (list: readonly Thing[]): { kind: Thing["kind"]; things: Thing[] }[] =>
  ORDER.map((kind) => ({ kind, things: list.filter((t) => t.kind === kind && t.count > 0) })).filter((s) => s.things.length > 0);

/** 1234 as "1.2k": the number has to fit under its picture. */
export const short = (n: number): string => (n < 1000 ? String(n) : n < 10_000 ? `${Math.floor(n / 100) / 10}k` : `${Math.floor(n / 1000)}k`);
