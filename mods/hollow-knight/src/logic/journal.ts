import type { Journal } from "../protocol.ts";

/** The creature to show first: the newest new one, else the one looked at last, else the last in the list. */
export function firstShown(journal: Journal, fresh: ReadonlySet<string>, last: string | undefined): string | undefined {
  const { list } = journal;
  const isNew = (id: string) => fresh.has(id) || fresh.has(`${id}:note`);
  return list.filter((c) => isNew(c.id)).at(-1)?.id ?? list.find((c) => c.id === last)?.id ?? list.at(-1)?.id;
}
