import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";
import type { Mark } from "./level.ts";
import { areasOf } from "./areas.ts";
import { apart, type Spot3 } from "./place.ts";
import { baseOf, quietName, wordsOf } from "./tricks.ts";

/** A trick somebody once did at a real place, as the game tells it. */
export type Classic = TopicData<typeof protocol, "tricks">["list"][number];
export interface Feat {
  id: string;
  /** Empty when the game does not say it, missing while its words are not read. */
  who?: string | undefined;
  what: string;
  /** The video, and often the year. */
  where?: string | undefined;
  done: boolean;
}
/** What a spot is, for its picture. */
export type Sort = "gap" | "rail" | "ledge" | "manual" | "bank" | "line" | "spot";
interface Called {
  name: string;
  sort: Sort;
}
/** Its name and picture say nothing about who did what there, and come from the place alone. */
export interface Spot extends Called {
  /** Of this level and no other, and the same as long as the level's marks are. */
  key: string;
  /** What the game's makers call it, which often is a trick or whoever did it, and a picture by what is done there: for when that may be told. */
  told: Called;
  /** Where it begins. Missing for lines the game gives no place, and for levels that were not read yet. */
  at?: Spot3 | undefined;
  /** Where one has to come down. */
  to?: Spot3 | undefined;
  feats: readonly Feat[];
  done: number;
}
export interface City {
  level: string;
  spots: readonly Spot[];
  tricks: number;
  done: number;
}

/** The game writes "Who - Trick - Video" in one text, and "Who - Video", "Who - Trick" or the place in the other. */
export function featOf({ id, title = "", text = "" }: Classic, done: boolean): Feat {
  const parts = (s: string) => s.split(/\s+-\s*|\s*-\s+/).flatMap((p) => p.trim() || []); // prettier-ignore
  const [short, long] = [parts(title), parts(text)];
  if (long.length > 2) return { id, who: long[0]!, what: long.slice(1, -1).join(", "), where: long.at(-1)!, done };
  const [a, b] = long.length === 2 ? [long, short] : [short, long];
  const [who, ...what] = a;
  if (!who) return { id, what: "No words for this one yet", done };
  const more = b.length === 2 && b[0] === who && b[1] !== what[0] ? b[1] : undefined;
  return { id, who: what.length ? who : "", what: what.join(", ") || who, where: more, done };
}

/** Words in the makers' name of a place, the surest first, and then words for tricks that are done on such things. */
const BY_NAME: readonly [Sort, RegExp][] = [
  ["manual", /manual|manny|\bpad\b/],
  ["rail", /rail|flat ?bar/],
  ["ledge", /ledge|hubba|bench|planter|curb|kerb|block|table|barrier/],
  ["gap", /stair|\bset\b|gap|\bsteps?\b|drop/],
  ["bank", /bank|ramp|quarter|\bwall|bowl/],
];
const WORD: Record<Sort, string> = { gap: "Gap", rail: "Rail", ledge: "Ledge", manual: "Pad", bank: "Bank", line: "Line", spot: "Spot" };
const BY_TRICK: readonly [Sort, RegExp][] = [
  ["manual", /manual/],
  ["ledge", /grind|slide|50-50|5-0|crook|smith|feeble|blunt/],
];
const byName = (name: string): Sort | undefined => BY_NAME.find(([, is]) => is.test(name.toLowerCase()))?.[0];
export function sortOf(name: string, feats: readonly Pick<Feat, "what">[]): Sort {
  const named = byName(name);
  if (named) return named;
  const most = BY_TRICK.find(([, is]) => feats.filter((f) => is.test(f.what.toLowerCase())).length * 2 > feats.length);
  return most?.[0] ?? "gap";
}

/** Starts as near as that to each other are one spot, metres. */
const ONE = 10;
const NO_PLACE = "";
/** Everything of it may be said: it was asked for, or there is nothing left to guess. */
export const isTold = (s: Spot, telling: string, revealed: ReadonlySet<string>) => telling === "reveal" || revealed.has(s.key) || s.done === s.feats.length;
export const calledOf = (s: Spot, told: boolean): Called => (told ? s.told : s);

/** Who did the tricks of a level. Whoever asks before the list was read gets one that is not known, and then nobody's name is told. */
export const whoIn = (level: string | undefined, all: readonly Classic[] | undefined): (string | undefined)[] =>
  all ? all.flatMap((c) => (c.level === level ? [featOf(c, false).who] : [])) : [undefined];

/** The tricks of one level by the place where they begin; the spots with the most tricks first. `whole`: the list was read to its end. */
export function cityOf(level: string, all: readonly Classic[], did: ReadonlySet<string>, marks: readonly Mark[] = [], whole = true): City {
  const places = new Map<string, Spot3>();
  for (const m of marks) if (m.kind === "challenge" && m.name && !places.has(m.name)) places.set(m.name, m.at[0]!);
  const known = [
    ...marks.flatMap((m) => (m.kind === "stop" && m.name ? [m.name] : [])),
    ...areasOf(marks, whoIn(level, whole ? all : undefined)).map((a) => a.name),
  ];

  type Draft = { key: string; at?: Spot3 | undefined; to?: Spot3 | undefined; feats: Feat[] };
  const drafts = new Map<string, Draft>();
  for (const c of all) {
    if (c.level !== level) continue;
    const from = c.route?.find(([start]) => places.has(start)) ?? c.route?.[0];
    const key = from ? baseOf(from[0]) : NO_PLACE;
    const feat = featOf(c, did.has(c.id));
    const draft = drafts.get(key);
    if (draft) draft.feats.push(feat);
    else {
      const [at, to] = from ? [places.get(from[0]), places.get(from[1])] : [];
      drafts.set(key, { key, at, to: to !== at ? to : undefined, feats: [feat] });
    }
  }
  const spots: Draft[] = [];
  for (const d of [...drafts.values()].sort((a, b) => b.feats.length - a.feats.length || (a.key < b.key ? -1 : 1))) {
    const near = d.at && spots.find((s) => s.at && apart(s.at, d.at!) <= ONE && Math.abs(s.at[2] - d.at![2]) < 4);
    if (near) near.feats.push(...d.feats);
    else spots.push(d);
  }
  const numbered = () => {
    const taken = new Map<string, number>();
    return (name: string) => {
      const n = (taken.get(name) ?? 0) + 1;
      taken.set(name, n);
      return n > 1 ? `${name} ${n}` : name;
    };
  };
  const [loud, quiet] = [numbered(), numbered()];
  const LINES: Called = { name: "Lines, anywhere", sort: "line" };
  const list = spots
    .sort((a, b) => Number(a.key === NO_PLACE) - Number(b.key === NO_PLACE) || b.feats.length - a.feats.length)
    .map((s) => {
      const words = wordsOf(s.key, known);
      const shy = quietName(words, s.feats.map((f) => f.who), known); // prettier-ignore
      const sort = byName(shy ?? "") ?? "spot";
      const called = s.key === NO_PLACE ? LINES : { name: quiet(shy ?? WORD[sort]), sort };
      const told = s.key === NO_PLACE ? LINES : { name: loud(words), sort: sortOf(words, s.feats) };
      return { ...s, ...called, told, key: `${level}/${s.key}`, done: s.feats.filter((f) => f.done).length };
    });
  return { level, spots: list, tricks: list.reduce((n, s) => n + s.feats.length, 0), done: list.reduce((n, s) => n + s.done, 0) };
}

/** All levels that have such tricks: this one first, then those with the most. */
export function citiesOf(
  all: readonly Classic[],
  did: ReadonlySet<string>,
  here: string | undefined,
  marksIn: (level: string) => readonly Mark[] | undefined,
  whole = true,
): City[] {
  const levels = [...new Set(all.flatMap((c) => c.level ?? []))];
  return levels.map((l) => cityOf(l, all, did, marksIn(l), whole)).sort((a, b) => Number(b.level === here) - Number(a.level === here) || b.tricks - a.tricks);
}

/** What is known to be done: a trick is news once. Undefined until the first whole list, and again after every pause in reading. */
export type Heard = ReadonlySet<string> | undefined;
/** `now`: the whole list, or undefined while there is none or nobody reads. What the first list after that holds may be from any time. */
export function hear(was: Heard, now: readonly string[] | undefined): { heard: Heard; news: string[] } {
  if (!now) return { heard: undefined, news: [] };
  return { heard: new Set([...(was ?? []), ...now]), news: was ? now.filter((id) => !was.has(id)) : [] };
}
