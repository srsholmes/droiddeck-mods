import type { TopicData } from "@mods/kit";
import { attributeOf } from "../data/skills.ts";
import type { protocol } from "../protocol.ts";
import { signed } from "./words.ts";

export type Skill = TopicData<typeof protocol, "sheet">["skills"][number];
export interface Reason {
  amount: string;
  text: string;
  /** Below what the attribute and the points give. */
  bad?: boolean;
}

const KINDS = { item: "Something you wear", thought: "A thought", drug: "A drug", damage: "Damage", signature: "Signature skill", other: "Something else" };

/** What changes the number itself, without what counts for one of the senses only. */
const counted = (skill: Skill) => (skill.because ?? []).filter((b) => !b.part).reduce((all, b) => all + b.amount, 0);

/** Where a skill's number comes from, the steady part first. Not `complete`: the parts do not add up to it. */
export function reasons(index: number, skill: Skill): { list: Reason[]; complete: boolean } {
  const list: Reason[] = [];
  if (skill.base !== undefined) list.push({ amount: String(skill.base), text: attributeOf(index).name });
  if (skill.rank) list.push({ amount: signed(skill.rank), text: skill.rank === 1 ? "Skill point spent" : "Skill points spent" });
  for (const b of skill.because ?? [])
    if (b.amount) list.push({ amount: signed(b.amount), text: `${b.name ?? KINDS[b.kind]}${b.part ? ` (${b.part} only)` : ""}`, bad: b.amount < 0 });
  const known = skill.base !== undefined && skill.rank !== undefined && skill.because !== undefined;
  return { list, complete: known && (skill.base ?? 0) + (skill.rank ?? 0) + counted(skill) === skill.value };
}

/** Raised or lowered against what the attribute and the points give: the sign on its portrait. */
export const shift = (skill: Skill) =>
  skill.value === undefined || skill.base === undefined || skill.rank === undefined ? counted(skill) : skill.value - skill.base - skill.rank;
