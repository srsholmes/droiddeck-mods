import { v, type TopicData } from "@mods/kit";
import { protocol } from "../protocol.ts";
import type { Shapes, Things } from "./level.ts";

/** What the page keeps of a level that was read once: it is there at once the next time. */
export interface Seen {
  boxes: readonly number[];
  green: readonly number[];
  things: Things["list"];
  /** Not all of it was read: these are fewer than there are. */
  part?: { shapes?: boolean | undefined; things?: boolean | undefined } | undefined;
}
/** Which levels are kept, the last used first, and how many letters each takes. */
export type Shelf = readonly { level: string; name?: string | undefined; size: number }[];

/** Letters of all levels together: each takes two bytes, and the storage of a page holds about five million. */
export const ROOM = 1_500_000;
export const KEPT_MOST = 40;

const numbers = v.array(v.pipe(v.number(), v.integer()));
const seen = v.object({ boxes: numbers, green: numbers, things: protocol.topics.things.entries.list, part: v.optional(v.object({ shapes: v.optional(v.boolean()), things: v.optional(v.boolean()) })) }); // prettier-ignore
export const readSeen = (value: unknown): Seen | undefined => {
  const r = v.safeParse(seen, value);
  return r.success ? r.output : undefined;
};
const row = v.object({ level: v.string(), name: v.optional(v.string()), size: v.pipe(v.number(), v.minValue(0)) });
/** The level the game says while it loads another one. */
export const TRAVELLING = "None";
export const readShelf = (value: unknown): Shelf | undefined =>
  Array.isArray(value) ? value.filter((x) => v.is(row, x) && x.level !== TRAVELLING).slice(0, KEPT_MOST) : undefined;

/** The level to the front. What is then too much goes from the end, never the first one. */
export function shelve(shelf: Shelf, now: { level: string; name?: string | undefined; size?: number }): { shelf: Shelf; gone: string[] } {
  const was = shelf.find((s) => s.level === now.level);
  const first = { level: now.level, name: now.name ?? was?.name, size: now.size ?? was?.size ?? 0 };
  let room = ROOM;
  const next: { level: string; name?: string | undefined; size: number }[] = [];
  const gone: string[] = [];
  for (const s of [first, ...shelf.filter((x) => x !== was)]) {
    room -= s.size;
    if (next.length && (room < 0 || next.length === KEPT_MOST)) gone.push(s.level);
    else next.push(s);
  }
  return { shelf: next, gone };
}

const isPart = (x: Shapes | Things) => x.state === "reading" || x.more === true;
/** Worth showing: all of it, or while it is read what there is. */
const some = <T extends Shapes | Things>(x: T | undefined, n: number): x is T => x?.state === "done" || (x?.state === "reading" && n > 0);
/**
 * What both messages say about a level; what could not be read comes from before. What is not all of it, as it is still read or too
 * much for a message, never takes the place of more.
 */
export function seenIn(shapes: Shapes | undefined, things: Things | undefined, before: Seen | undefined): Seen | undefined {
  const count = (x: { boxes: readonly number[]; green: readonly number[] }) => x.boxes.length / 8 + x.green.length / 5;
  /** Whether what is new wins: `old` and `n` are how many there were and are. */
  const wins = (x: Shapes | Things, n: number, old: number, oldPart: boolean | undefined) => !isPart(x) || !old || (oldPart === true && n >= old);
  const a = some(shapes, shapes ? count(shapes) : 0) && wins(shapes, count(shapes), before ? count(before) : 0, before?.part?.shapes) ? shapes : undefined;
  const b = some(things, things?.list.length ?? 0) && wins(things, things.list.length, before?.things.length ?? 0, before?.part?.things) ? things : undefined;
  if (!a && !b) return before;
  const part = { shapes: a ? isPart(a) : before?.part?.shapes, things: b ? isPart(b) : before?.part?.things };
  return {
    boxes: a?.boxes ?? before?.boxes ?? [],
    green: a?.green ?? before?.green ?? [],
    things: b?.list ?? before?.things ?? [],
    ...((part.shapes || part.things) && { part }),
  };
}

/** The last that was said about tricks, missions and the names of levels, for when the game is closed or still reads them. */
export interface Book {
  tricks?: TopicData<typeof protocol, "tricks">["list"] | undefined;
  done?: readonly string[] | undefined;
  tasks?: TopicData<typeof protocol, "tasks">["list"] | undefined;
  names?: Readonly<Record<string, string>> | undefined;
}
const { tricks, done, tasks } = protocol.topics;
/** Every part that is still good is kept. */
export function readBook(value: unknown): Book | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const from = value as Record<string, unknown>;
  const part = <S extends v.GenericSchema>(schema: S, key: string): v.InferOutput<S> | undefined => {
    const r = v.safeParse(schema, from[key]);
    return r.success ? r.output : undefined;
  };
  return {
    tricks: part(tricks.entries.list, "tricks"),
    done: part(done.entries.list, "done"),
    tasks: part(tasks.entries.list, "tasks"),
    names: part(v.record(v.string(), v.string()), "names"),
  };
}
type Tasks = NonNullable<Book["tasks"]>;
/** The words of a list are read after the rest: until then those that were known before stand. */
export function withWords(now: Tasks, before: Tasks | undefined): Tasks {
  return now.map((m) => {
    const was = before?.find((x) => x.id === m.id);
    if (!was) return m;
    const steps = m.steps.map((s, i) => {
      const text = s.text ?? was.steps[i]?.text;
      return text === undefined ? s : { ...s, text };
    });
    return { ...was, ...m, steps: steps.length ? steps : was.steps, tracked: m.tracked };
  });
}
/** Steps of last time stand in for some that the game did not tell yet. */
export const isPartly = (now: Tasks, before: Tasks | undefined): boolean =>
  now.some((m) => !m.steps.length && before?.some((x) => x.id === m.id && x.steps.length > 0));
function tricksWithWords(now: NonNullable<Book["tricks"]>, before: Book["tricks"]): NonNullable<Book["tricks"]> {
  const old = new Map(before?.map((c) => [c.id, c]));
  return now.map((c) => (c.title === undefined && c.text === undefined && old.has(c.id) ? { ...old.get(c.id)!, ...c } : c));
}
/** The old one when both say the same, so that nothing is drawn or written again. */
const same = <T>(next: T, was: T): T => (next === was || JSON.stringify(next) === JSON.stringify(was) ? was : next);
type Said<K extends "tricks" | "done" | "tasks" | "levels"> = TopicData<typeof protocol, K> | undefined;
/** The book with what is known now. The same book when nothing in it is new. */
export function bookWith(book: Book, now: { tricks: Said<"tricks">; done: Said<"done">; tasks: Said<"tasks">; levels: Said<"levels"> }): Book {
  const names = now.levels?.list.length ? { ...book.names, ...Object.fromEntries(now.levels.list.map((l) => [l.level, l.name])) } : book.names;
  const next: Book = {
    tricks: same(now.tricks?.state === "done" ? tricksWithWords(now.tricks.list, book.tricks) : book.tricks, book.tricks),
    done: same(now.done?.state === "done" ? now.done.list : book.done, book.done),
    tasks: same(now.tasks?.state === "done" ? withWords(now.tasks.list, book.tasks) : book.tasks, book.tasks),
    names: names && book.names && Object.keys(names).every((k) => names[k] === book.names![k]) ? book.names : names,
  };
  return (Object.keys(next) as (keyof Book)[]).every((k) => next[k] === book[k]) ? book : next;
}
