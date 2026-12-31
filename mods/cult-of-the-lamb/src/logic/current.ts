import type { Topic } from "../protocol.ts";

type Part = "cult" | "flock" | "stores" | "crusade" | "map";

/** What a topic holds, if it still counts: of the save that is open, and of a part that has not turned itself off. */
export const current = <T extends { load: number }>(topic: T | undefined, part: Part, status: Topic<"status"> | undefined): T | undefined =>
  status?.stage === "playing" && topic?.load === status.load && status.parts[part] !== "off" ? topic : undefined;

/** Parts a screen draws besides its own that have turned themselves off, in words. */
export const missing = (parts: readonly (readonly [Part, string])[], status: Topic<"status">): string[] =>
  parts.filter(([part]) => status.parts[part] === "off").map(([, name]) => name);
