import type { Member } from "./battle.ts";
import type { Tables } from "./tables.ts";

export interface Lesson {
  spell: number;
  name: string;
  percent: number;
  /** Percent gained per magic point. */
  rate: number;
  /** Magic points still needed; 0 when learned. */
  points: number;
}

/** What a member's esper is teaching, nearest to done first and learned ones last. */
export function lessons(member: Member, t: Tables): Lesson[] {
  const known = new Map(member.skills);
  return (t.espers.get(member.esper ?? 0) ?? [])
    .flatMap(({ spell, rate }) => {
      const name = t.names.get(spell);
      if (!name || rate <= 0) return [];
      const percent = known.get(spell) ?? 0;
      return [{ spell, name, percent, rate, points: Math.ceil((100 - percent) / rate) }];
    })
    .sort((a, b) => (a.points || Infinity) - (b.points || Infinity));
}

/** The party member and spell with the fewest magic points to go. */
export function closest(party: Member[], t: Tables): { member: Member; lesson: Lesson } | undefined {
  return party
    .flatMap((member) => {
      const lesson = lessons(member, t).find((l) => l.points > 0);
      return lesson ? [{ member, lesson }] : [];
    })
    .sort((a, b) => a.lesson.points - b.lesson.points)[0];
}
