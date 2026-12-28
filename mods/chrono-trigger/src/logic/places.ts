import type { Room, Tables } from "../art/tables.ts";
import { HEROES } from "../data/heroes.ts";
import { CLOSING, ERA_OF_BANK, ERAS, NEXT, OPEN_WORLD, SIDE_STORIES, type Era, type Flag } from "../data/story.ts";

/** One bit of the save's flags; `at` counts from 1, 0 is the story counter. */
export const flag = (flags: string, [at, bits]: Flag) => (parseInt(flags.slice(2 * at - 2, 2 * at), 16) & bits) !== 0;
/** Chest n is bit n of the flags, from their first byte on. */
export const opened = (flags: string, chest: number) => flag(flags, [(chest >> 3) + 1, 1 << (chest & 7)]);

export interface Place {
  name: string;
  bank: number;
  left: number;
  opened: number;
}

/** The game writes "<NAME_LUC>'s House". */
export const heroNames = (text: string, names: ReadonlyMap<number, string>) =>
  text.replace(/<NAME_(\w+)>/g, (all, short: string) => {
    const id = HEROES.findIndex((h) => h.name.toUpperCase().startsWith(short));
    return id < 0 ? all : (names.get(id) ?? HEROES[id]!.name);
  });

const same = (a: Room, b: Room) => a.name === b.name && a.bank === b.bank;
const left = (room: Room, flags: string) => room.chests.filter((n) => !opened(flags, n)).length;

/** Room 0 is what the game has loaded while you name Crono, before there is a place to be in. */
export const atPlace = (room: number | undefined) => room || undefined;

export function here(tables: Tables, room: number, flags: string) {
  const now = tables.rooms[room];
  if (!now) return undefined;
  const whole = now.name ? tables.rooms.filter((r) => same(r, now)) : [now];
  return {
    name: now.name,
    era: ERA_OF_BANK[now.bank],
    inRoom: left(now, flags),
    inPlace: whole.reduce((n, r) => n + left(r, flags), 0),
    chests: whole.reduce((n, r) => n + r.chests.length, 0),
  };
}

/** Every place of the five eras with chests. */
export function places(tables: Tables, flags: string): Place[] {
  const all = new Map<string, Place>();
  for (const r of tables.rooms) {
    if (!r.name || !r.chests.length || !ERA_OF_BANK[r.bank]) continue;
    const key = `${r.bank} ${r.name}`;
    const p = all.get(key) ?? { name: r.name, bank: r.bank, left: 0, opened: 0 };
    const n = left(r, flags);
    all.set(key, { ...p, left: p.left + n, opened: p.opened + r.chests.length - n });
  }
  return [...all.values()];
}

const gone = (p: { name: string; bank: number }, story: number) => CLOSING.some((c) => c.place === p.name && c.bank === p.bank && story > c.last);

type Spot = { name?: string | undefined; era?: Era | undefined };
const isHere = (p: Place, now?: Spot) => p.name === now?.name && ERA_OF_BANK[p.bank] === now?.era;

/** Places where something was opened and something was not, which can still be visited. */
export const leftBehind = (all: readonly Place[], story: number, now?: Spot) =>
  all.filter((p) => p.opened > 0 && p.left > 0 && !gone(p, story) && !isHere(p, now)).sort((a, b) => b.left - a.left);

/** The place the story is about to take away, with its chests still shut. Only one you have been in is named. */
export function closing(all: readonly Place[] | undefined, story: number, now?: Spot): { name?: string; left?: number } | undefined {
  const c = CLOSING.find((x) => story >= x.from && story <= x.last);
  if (!c) return undefined;
  const p = all?.find((x) => x.name === c.place && x.bank === c.bank);
  if (all && !p?.left) return undefined;
  const been = p && (p.opened > 0 || isHere(p, now));
  return been ? { name: p.name, left: p.left } : {};
}

/** `from` tells one step from another. */
export function next(story: number): { from: number; era: string; text: string } {
  const n = NEXT.filter((x) => x.from <= story).at(-1)!;
  return { from: n.from, era: ERAS[n.era], text: n.text };
}

export const sideStories = (story: number, flags: string) =>
  story < OPEN_WORLD ? [] : SIDE_STORIES.map((s) => ({ name: s.name, where: s.where, era: ERAS[s.era], done: s.done.some((f) => flag(flags, f)) }));
