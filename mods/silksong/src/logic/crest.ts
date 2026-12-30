import type { Crest } from "../protocol.ts";

export type Tool = Crest["tools"][number];
export type Slot = Crest["slots"][number];
export type Kind = Tool["kind"];

export const KINDS: readonly Kind[] = ["skill", "red", "blue", "yellow"];

/** The tools of one kind after another, in the game's order. */
export const sorted = (tools: readonly Tool[]): Tool[] => KINDS.flatMap((kind) => tools.filter((t) => t.kind === kind));

export interface Ring {
  /** The crest's own picture. */
  art: { x: number; y: number; w: number; h: number } | undefined;
  /** Middle of each slot, in px from the top left, in the order of the crest's own slots. */
  slots: { slot: Slot; x: number; y: number }[];
}

/** Puts the crest and its slots into a box: one scale for both, because the game places the slots on its drawing. The slots keep `slot` px of room. */
export function ring(crest: Crest, w: number, h: number, slot: number): Ring {
  const own = crest.slots.filter((s) => !s.extra);
  const wide = Math.max(0, ...own.map((s) => Math.abs(s.x)));
  const tall = Math.max(0, ...own.map((s) => Math.abs(s.y)));
  const [artW, artH] = [crest.w ?? 0, crest.h ?? 0];
  const scale = Math.min(
    ...[
      wide && (w - slot) / 2 / wide,
      tall && (h - slot) / 2 / tall,
      artW && w / 2 / (artW / 2 + Math.abs(crest.x ?? 0)),
      artH && h / 2 / (artH / 2 + Math.abs(crest.y ?? 0)),
    ].filter((s) => s > 0),
    1e4,
  );
  return {
    art:
      artW && artH
        ? { x: w / 2 + ((crest.x ?? 0) - artW / 2) * scale, y: h / 2 - ((crest.y ?? 0) + artH / 2) * scale, w: artW * scale, h: artH * scale }
        : undefined,
    slots: own.map((s) => ({ slot: s, x: w / 2 + s.x * scale, y: h / 2 - s.y * scale })),
  };
}
