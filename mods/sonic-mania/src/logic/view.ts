import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

export type Data<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K>;
export type Act = Extract<Data<"act">, { active: true }>;

/** The marks or the place, when they belong to this act and not to the one before. */
export const ofAct = <T extends { visit: number }>(told: T | undefined, act: Act): T | undefined => (told?.visit === act.visit ? told : undefined);

/** Which page of the panel the game asks for. */
export function pageOf(
  stage: Data<"status">["stage"] | undefined,
  act: Data<"act"> | undefined,
): "act" | "special" | "bonus" | "menu" | "unsupported" | "stopped" {
  if (stage === "unsupported" || stage === "stopped" || stage === "special" || stage === "bonus") return stage;
  return stage === "act" && act?.active ? "act" : "menu";
}

/** The digit of the title card: "2M" is Metal Sonic's part of act 2, "1K" Knuckles' act 1. */
export const actNumber = (act: string | undefined): string | undefined => /^[123]/.exec(act ?? "")?.[0];

const NAMES: Record<number, string> = { 1: "Sonic", 2: "Tails", 4: "Knuckles", 8: "Mighty", 16: "Ray" };
export const nameOf = (who: number): string => NAMES[who] ?? "Player";
