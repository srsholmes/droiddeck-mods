import type { TopicData } from "@mods/kit";
import { moves } from "../data/abilities.ts";
import type { protocol } from "../protocol.ts";

type Tree = TopicData<typeof protocol, "tree">;
export type Skill = Tree["lanes"][number]["skills"][number];
type Have = TopicData<typeof protocol, "have"> | undefined;

/** have: learned. open: everything it needs is there. shut: something is missing. The points are not part of it. */
export type SkillState = "have" | "open" | "shut" | "unknown";

export function stateOf(skill: Skill, have: Have): SkillState {
  if (!have) return "unknown";
  if (have.abilities.includes(skill.id)) return "have";
  return skill.needs.every((id) => have.abilities.includes(id)) ? "open" : "shut";
}

export const costOf = (skill: Skill, hard: boolean | undefined) => (hard ? skill.hard : skill.cost);
export const points = (n: number) => `${n} ability ${n === 1 ? "point" : "points"}`;

/** What a skill needs, by name, and whether Ori has it. Something without a name we know is left out. */
export function needsOf(skill: Skill, tree: Tree, have: Have): { id: number; name: string; met: boolean }[] {
  const all = tree.lanes.flatMap((l) => l.skills);
  return skill.needs.flatMap((id) => {
    const name = all.find((s) => s.id === id)?.name ?? have?.moves.find((m) => m.id === id)?.name ?? moves[id]?.name;
    return name ? { id, name, met: have?.abilities.includes(id) ?? false } : [];
  });
}
