import type { Mark } from "./level.ts";
import type { Spot3 } from "./place.ts";
import { isPerson, isTrick, wordsOf } from "./tricks.ts";

/** A part of the level that has a name of its own. */
export interface Area {
  name: string;
  at: Spot3;
}
/** So many things have to be called after it, and so close together most of them are, metres. */
const CALLED = 4;
const SPREAD = 60;
/** Words for what stands anywhere, and for tricks: no names of places. */
const THINGS =
  /^(\w|\d+|ledges?|stairs?|steps?|rails?|hand|handrail|bench(es)?|gaps?|streets?|sidewalk|curbs?|kerbs?|planters?|hubbas?|banks?|walls?|manuals?|manny|grinds?|slides?|flips?|tricks?|lines?|left|right|big|small|high|long|low|out|drop|the|to|over|skate|shop|goto|go|start|end|landing|none|quest|test|chat|qst|double|set|block|round|curved|concrete|fountain|trash|can)$/i;
const PLACES = /^(plaza|park|square|center|station|bridge|school|church)$/i;
const middle = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1]!;

/**
 * The names of squares and parks: the makers call what is on them after them, as in "BigPlazaLedge1" and "BigPlaza_Stairs". Two words that
 * many share are better than one. `who`: of all tricks of the level, undefined or empty where that is not known. Things are called after
 * them and after tricks too, and those are not told: unless the game's own map has the word, it is no name then.
 */
export function areasOf(marks: readonly Mark[], who: readonly (string | undefined)[] = []): Area[] {
  const onMap = new Set(marks.flatMap((m) => (m.kind === "stop" && m.name ? m.name.toLowerCase().split(/\W+/) : [])));
  const sure = who.every(Boolean);
  const isName = (w: string) => !THINGS.test(w) && (onMap.has(w.toLowerCase()) || (sure && !isTrick(w) && !isPerson(w, who)));
  const named = new Map<string, { name: string; at: Spot3 }[]>();
  for (const m of marks) {
    if (m.kind !== "challenge" || !m.name) continue;
    const words = wordsOf(m.name).split(" ");
    for (const n of [2, 1]) {
      const some = words.slice(0, n);
      if (some.length < n || !some.every(isName) || PLACES.test(some[0]!) || some.join("").length < 4) continue;
      const key = some.join(" ").toLowerCase();
      named.set(key, [...(named.get(key) ?? []), { name: m.name, at: m.at[0]! }]);
    }
  }
  const areas: Area[] = [];
  const by = [...named]
    .filter(([, all]) => new Set(all.map((a) => a.name)).size >= CALLED)
    .sort((a, b) => Number(b[0].includes(" ")) - Number(a[0].includes(" ")) || b[1].length - a[1].length);
  for (const [key, all] of by) {
    const at: Spot3 = [middle(all.map((a) => a.at[0])), middle(all.map((a) => a.at[1])), middle(all.map((a) => a.at[2]))];
    if (middle(all.map((a) => Math.hypot(a.at[0] - at[0], a.at[1] - at[1]))) > SPREAD) continue;
    const name = key.replace(/\b[a-z]/g, (c) => c.toUpperCase());
    if (areas.some((a) => a.name.startsWith(name) || Math.hypot(a.at[0] - at[0], a.at[1] - at[1]) < 25)) continue;
    areas.push({ name, at });
  }
  return areas;
}

/** A stop this near may lend its place to a name, metres. */
const REACH = 120;
/**
 * The names for the map, each at the stop the game itself has there. Never between the things that were called after it: those are the
 * spots, and where they are is not told before it is asked for. Without a stop near it a name is left out.
 */
export function namesAt(marks: readonly Mark[], who: readonly (string | undefined)[] = []): Area[] {
  const stops = marks.flatMap((m) => (m.kind === "stop" && m.name ? [{ name: m.name.toLowerCase(), at: m.at[0]! }] : []));
  return areasOf(marks, who).flatMap(({ name, at }) => {
    const low = name.toLowerCase();
    if (stops.some((s) => s.name === low)) return []; // its plate says it
    const far = (s: { at: Spot3 }) => Math.hypot(s.at[0] - at[0], s.at[1] - at[1]);
    const near = stops.filter((s) => far(s) <= REACH).sort((p, q) => Number(q.name.includes(low)) - Number(p.name.includes(low)) || far(p) - far(q))[0];
    return near ? [{ name, at: near.at }] : [];
  });
}
