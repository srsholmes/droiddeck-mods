import { readStored, writeStored, type TopicData } from "@mods/kit";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bookWith, readBook, readSeen, readShelf, seenIn, shelve, type Seen } from "../logic/kept.ts";
import type { Shapes, Things } from "../logic/level.ts";
import { readPins, type Pin, type Pins } from "../logic/pins.ts";
import { shortNames } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

const SHELF = "session.levels";
const BOOK = "session.book";
const PINS = "session.pins";
const keyOf = (level: string) => `session.level.${level}`;
const load = (level: string) => readStored(keyOf(level), readSeen);
function forget(keys: (key: string) => boolean) {
  try {
    for (const key of Object.keys(localStorage)) if (keys(key)) localStorage.removeItem(key);
  } catch {
    // blocked
  }
}
/** What versions before 0.3 kept: the log of tricks and the maps of covered ground. */
const OLD = /^session\.(log|maps|map\..*)$/;

type Topic<K extends "tricks" | "done" | "tasks" | "levels" | "place"> = TopicData<typeof protocol, K> | undefined;
interface News {
  place: Topic<"place">;
  shapes: Shapes | undefined;
  things: Things | undefined;
  tricks: Topic<"tricks">;
  done: Topic<"done">;
  tasks: Topic<"tasks">;
  levels: Topic<"levels">;
}

/** What was read once, kept for the next start: levels, the tricks and missions, and the player's pins. */
export function useKept(news: News) {
  const { place, shapes, things, tricks, done, tasks, levels } = news;
  const [shelf, setShelf] = useState(() => {
    const kept = readStored(SHELF, readShelf) ?? [];
    // a level that is not on the shelf would never go
    forget((k) => OLD.test(k) || (k.startsWith(keyOf("")) && !kept.some((s) => keyOf(s.level) === k)));
    return kept;
  });
  const [pins, setPins] = useState<Pins>(() => readStored(PINS, readPins) ?? {});
  const [stored, setStored] = useState(() => readStored(BOOK, readBook) ?? {});
  const [round, setRound] = useState(0);

  const book = useMemo(() => bookWith(stored, { tricks, done, tasks, levels }), [stored, tricks, done, tasks, levels]);
  useEffect(() => {
    if (book !== stored) (writeStored(BOOK, book), setStored(book));
  }, [book, stored]);

  /** The level he is in, or with the game closed the one he was in last. */
  const level = place?.level ?? shelf[0]?.level;
  /** What is known of it by now, in the storage too. */
  const last = useRef<{ level: string; seen: Seen | undefined }>(undefined);
  const of = <T extends { level: string }>(x: T | undefined) => (x?.level === level ? x : undefined);
  const [here, marked] = [of(shapes), of(things)];
  const seen = useMemo(() => {
    if (level === undefined) return undefined;
    if (last.current?.level !== level) last.current = { level, seen: load(level) };
    return seenIn(here, marked, last.current.seen);
  }, [level, here, marked, round]);
  const latest = useRef(shelf);
  latest.current = shelf;
  useEffect(() => {
    if (!place) return;
    const body = seen && seen !== last.current?.seen ? JSON.stringify(seen) : undefined;
    const was = latest.current[0];
    if (!body && was?.level === place.level && was.name === place.name) return;
    const next = shelve(latest.current, { ...place, ...(body && { size: body.length }) });
    for (const l of next.gone) forget((k) => k === keyOf(l));
    if (body) (writeStored(keyOf(place.level), seen), (last.current = { level: place.level, seen }));
    writeStored(SHELF, next.shelf);
    setShelf(next.shelf);
  }, [place?.level, place?.name, seen]);

  /** Other levels are looked up only when somebody asks, and once. */
  const others = useRef(new Map<string, Seen | undefined>());
  const seenOf = useCallback(
    (l: string): Seen | undefined => {
      if (l === level) return seen;
      if (!others.current.has(l)) others.current.set(l, load(l));
      return others.current.get(l);
    },
    [level, seen],
  );
  useEffect(() => void others.current.clear(), [level, round]);

  const change = useCallback((l: string, how: (pins: readonly Pin[]) => readonly Pin[]) => {
    setPins((was) => {
      const next = { ...was, [l]: how(was[l] ?? []) };
      writeStored(PINS, next);
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    forget((k) => k.startsWith(keyOf("")) || k === SHELF || k === BOOK || k === PINS);
    last.current = undefined;
    (setShelf([]), setPins({}), setStored({}), setRound((n) => n + 1));
  }, []);
  const names = useMemo(() => {
    const shelved = Object.fromEntries(shelf.flatMap((s) => (s.name ? [[s.level, s.name]] : [])));
    return shortNames({ ...shelved, ...book.names, ...(place?.name && { [place.level]: place.name }) });
  }, [shelf, book.names, place?.level, place?.name]);
  const nameOfLevel = (l: string): string | undefined => names[l];
  return {
    level,
    seen,
    seenOf,
    book,
    pins,
    change,
    clear,
    nameOfLevel,
    kept: shelf.length > 0 || Object.values(pins).some((p) => p.length > 0) || Object.values(book).some((x) => x !== undefined),
  };
}
