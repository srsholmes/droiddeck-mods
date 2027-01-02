import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import { flat, type Spot3 } from "./place.ts";

/** What the helper says about where he is. */
export type Way = TopicData<typeof protocol, "way">;
export const [, AIR, , FOOT] = [0, 1, 2, 3] as const;

type Point = Way["points"][number];
/** The points that are new to somebody who knows all up to number `known`. */
const fresh = (way: Way, known: number): Point[] => way.points.filter((_, i) => way.n - way.points.length + 1 + i > known);

/** So many points of the way are drawn. */
export const TRAIL_MOST = 220;
export interface Trail {
  run: string;
  level: string;
  n: number;
  points: readonly Point[];
}
/** The way he came, for as long as the page is open. */
export function trail(was: Trail | undefined, way: Way): Trail {
  const same = was?.run === way.run && was.level === way.level && way.n >= was.n;
  if (same && way.n === was.n) return was;
  const news = fresh(way, same ? was.n : 0);
  const gap = same && way.n - way.points.length > was.n; // points that never came: nothing may join over them
  const points = news.map((point, i) => (i === 0 && gap ? cut(point) : point));
  return { run: way.run, level: way.level, n: way.n, points: [...(same ? was.points : []), ...points].slice(-TRAIL_MOST) };
}
const cut = ([x, y, z, how]: Point): Point => [x, y, z, how, 1];

/** Pieces of one kind to draw, oldest first; `age` is 1 for the newest and goes to 0. */
export function pieces(points: readonly Point[], most = 24): { how: Point[3]; age: number; at: Spot3[] }[] {
  const all: { how: Point[3]; age: number; at: Spot3[] }[] = [];
  points.forEach((p, i) => {
    const last = all.at(-1);
    const here = flat(p);
    const age = (i + 1) / points.length;
    if (last && !p[4] && last.how === p[3] && last.at.length < most) return void (last.at.push(here), (last.age = age));
    const before = i > 0 && !p[4] ? [flat(points[i - 1]!)] : [];
    all.push({ how: p[3], age, at: [...before, here] });
  });
  return all.filter((x) => x.at.length > 1);
}
