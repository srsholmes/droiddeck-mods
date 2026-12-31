export interface Goal {
  depth: number;
  name: string;
  current: boolean;
  done: boolean;
}
export interface Row<G extends Goal> {
  /** Its place in the game's list; stays the same while the list does. */
  key: string;
  goal: G;
}

/**
 * The goals as they are read: the one the game points at first, with all that belongs to it, then the others in the game's
 * order. In each, what is done comes last.
 */
export function rowsOf<G extends Goal>(list: readonly G[]): Row<G>[] {
  const groups: Row<G>[][] = [];
  list.forEach((goal, i) => {
    const row = { key: `${i} ${goal.name}`, goal };
    if (goal.depth === 0 || !groups.length) groups.push([row]);
    else groups.at(-1)!.push(row);
  });
  const first = groups.findIndex((g) => g.some((r) => r.goal.current));
  if (first > 0) groups.unshift(...groups.splice(first, 1));
  return groups.flatMap(([head, ...parts]) => [head!, ...parts.filter((r) => !r.goal.done), ...parts.filter((r) => r.goal.done)]);
}
