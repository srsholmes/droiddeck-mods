import type { Journal } from "../protocol.ts";

export type Row = Journal["chapters"][number];

/** What a chapter still holds, as far as the save has opened it. */
export function left(row: Row, sides: number) {
  const hearts = row.hearts.slice(0, sides).filter((h) => !h).length;
  return { berries: Math.max(0, row.total - row.berries), cassette: row.cassette || row.hearts.length < 2 ? 0 : 1, hearts };
}
/** A chapter without hearts (Farewell) has nothing to collect: finishing it is what counts. */
export const complete = (row: Row, sides: number) => Object.values(left(row, sides)).every((n) => n === 0) && (row.hearts.length > 0 || row.done[0] === true);

/** Prologue and epilogue hold nothing. Of the chapters ahead, one stands for all: how many there are is a surprise too. */
export function rows(journal: Journal): Row[] {
  const list = journal.chapters.filter((c) => !c.interlude);
  const ahead = list.findIndex((c) => c.name === undefined);
  return ahead < 0 ? list : list.filter((c, i) => c.name !== undefined || i === ahead);
}
