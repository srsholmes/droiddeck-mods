import { useEffect, useRef, useState } from "react";

/** A topic that says which opened save it belongs to. */
export interface Loaded {
  load?: number;
}

/**
 * Tells what is new in one topic. The first message is only a starting point, and so is the first one after anything that may have
 * hidden changes: another save, the same one opened again, a broken link, the title screen, a part that turned itself off.
 */
export class Watcher<T extends Loaded, N> {
  private was: T | undefined;
  private old: T | undefined;
  private readonly known = new Set<string>();

  /**
   * @param ids Everything in the state that can be new.
   * @param compare `isNew` is false for what was there before during this save, also when it was gone for a while.
   */
  constructor(
    private readonly ids: (state: T) => readonly string[],
    private readonly compare: (was: T, now: T, isNew: (id: string) => boolean) => N | undefined,
  ) {}

  /** @param linked False while the game is not connected. What the page still holds then is no starting point later. */
  next(now: T | undefined, linked: boolean): N | undefined {
    if (!linked) this.old = now;
    const state = linked && now !== this.old ? now : undefined;
    const was = this.was;
    if (state === was) return undefined;
    const same = was !== undefined && state?.load !== undefined && was.load === state.load;
    const news = same ? this.compare(was, state, (id) => !this.known.has(id)) : undefined;
    if (!same) this.known.clear();
    for (const id of state ? this.ids(state) : []) this.known.add(id);
    this.was = state;
    return news;
  }
}

/** Runs a watcher over a topic. Keep it where it is not taken off the page by a change of tab. */
export function useWatcher<T extends Loaded, N>(make: () => Watcher<T, N>, state: T | undefined, linked: boolean, tell: (news: N) => void): void {
  const watcher = useRef<Watcher<T, N>>(undefined);
  const latest = useRef(tell);
  latest.current = tell;
  useEffect(() => {
    const news = (watcher.current ??= make()).next(state, linked);
    if (news !== undefined) latest.current(news);
  }, [state, linked]);
}

/** Something that shows for a while and then goes by itself. A newer one takes its place. */
export function useForAWhile<N>(ms: number): [now: { value: N; id: number } | undefined, show: (value: N | undefined) => void] {
  const [now, set] = useState<{ value: N; id: number }>();
  const last = useRef(0);
  useEffect(() => {
    if (!now) return;
    const timer = setTimeout(() => set(undefined), ms);
    return () => clearTimeout(timer);
  }, [now, ms]);
  return [now, (value) => set(value === undefined ? undefined : { value, id: ++last.current })];
}
