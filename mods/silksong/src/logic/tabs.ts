import type { Crest, Status, Tasks } from "../protocol.ts";

export type TabKey = "map" | "crest" | "tasks" | "setup";

/** The tabs with something in them. The others are left out without a sign, or a new player would know what is coming. One that cannot be read stays, to say so. */
export function shownTabs(status: Status | undefined, crest: Crest | undefined, tasks: Tasks | undefined): TabKey[] {
  const off = (part: string) => status?.parts[part] === "off";
  return [
    "map",
    ...(crest?.tools.length || off("crest") ? ["crest" as const] : []),
    ...(tasks?.list.length || off("tasks") ? ["tasks" as const] : []),
    "setup",
  ];
}
