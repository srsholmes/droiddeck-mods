import type { Charms, Finds, Journal, Knight } from "../protocol.ts";

/** Something that just happened. */
export type News =
  { kind: "charm"; charm: Charms["owned"][number] } | { kind: "shard" | "vessel"; /** Carried now, 0 when it became a whole one. */ pieces: number };

/** What the one line under the map says. A tap goes where `to` says; without it there is nothing to go to. */
export interface Line {
  kind: "act" | "news" | "shade" | "tip";
  /** Name of a picture. A tip has none. */
  pic?: string;
  /** Our own words before the name: the first to go when the line is too long. */
  before?: string;
  name: string;
  after?: string;
  geo?: number;
  to?: { tab: "charms" | "finds"; id?: number } | "shade" | "undo";
}

/** The only new charm, or the first of two. */
export function newCharm(_: Charms, now: Charms, isNew: (id: string) => boolean): News | undefined {
  const fresh = now.owned.filter((c) => isNew(String(c.id)));
  return fresh.length > 0 && fresh.length <= 2 ? { kind: "charm", charm: fresh[0]! } : undefined;
}
/** A mask shard or vessel fragment more. Told by what is carried: which one it was, the game only writes down when the room is left. */
export function newPiece(was: Finds, now: Finds): News | undefined {
  const more = (before: number, after: number, whole: number) => {
    if (after > before) return after >= whole ? 0 : after;
    return before === whole - 1 && after === 0 ? 0 : undefined;
  };
  const shard = more(was.shardPieces, now.shardPieces, 4);
  if (shard !== undefined) return { kind: "shard", pieces: shard };
  const vessel = more(was.vesselPieces, now.vesselPieces, 3);
  return vessel === undefined ? undefined : { kind: "vessel", pieces: vessel };
}

export const charmIds = (charms: Charms) => charms.owned.map((c) => String(c.id));
export const findIds = (finds: Finds) => [...finds.grubs, ...finds.shards.map((s) => `shard ${s}`), ...finds.vessels.map((s) => `vessel ${s}`)];
/** A creature is new twice: when it is first beaten, and when its note was earned. */
export const creatureIds = (journal: Journal) => journal.list.flatMap((c) => (c.note === undefined ? [c.id] : [c.id, `${c.id}:note`]));

/** What the player did on the map, then what just happened, then where the shade is, then a tip for who wants them. */
export function lineFor(act: string | undefined, news: News | undefined, shade: Knight["shade"], tip: string | undefined): Line | undefined {
  if (act) return { kind: "act", pic: "ui:quill", name: act, to: act.endsWith(".") ? "undo" : undefined };
  if (news?.kind === "charm")
    return { kind: "news", pic: news.charm.pic, before: "New charm", name: news.charm.name, to: { tab: "charms", id: news.charm.id } };
  if (news) {
    const [pic, piece, whole, of] =
      news.kind === "shard" ? ["ui:mask_large", "Mask shard", "A new mask", 4] : ["ui:vessel", "Vessel fragment", "A new soul vessel", 3];
    return {
      kind: "news",
      pic: pic as string,
      ...(news.pieces ? { name: piece as string, after: `${news.pieces} of ${of}` } : { name: whole as string }),
      to: { tab: "finds" },
    };
  }
  if (shade)
    return {
      kind: "shade",
      pic: "ui:shade",
      ...(shade.area ? { before: "Your shade waits in", name: shade.area } : { name: "Your shade waits" }),
      geo: shade.geo,
      to: shade.x !== undefined && shade.y !== undefined ? "shade" : undefined,
    };
  return tip ? { kind: "tip", name: tip } : undefined;
}
