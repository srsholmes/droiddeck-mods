import type { TopicData } from "@mods/kit";
import { useState } from "react";
import type { Art } from "../art/use-art.ts";
import { lanes, moves, skillTextures } from "../data/abilities.ts";
import { costOf, needsOf, points, stateOf } from "../logic/skills.ts";
import { plain } from "../logic/words.ts";
import { Bough } from "../parts/bough.tsx";
import { Ground } from "../parts/forest.tsx";
import { Icon } from "../parts/icon.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;

/** The game's skill tree without opening its menu: three branches, and what the tapped skill does, costs and needs. */
export function SkillsScreen({ art, tree, have, ori, broken }: { art: Art; tree: Topic<"tree">; have: Topic<"have">; ori: Topic<"ori">; broken: boolean }) {
  const [open, setOpen] = useState<number>();
  if (!tree)
    return <p className="page shade grid place-items-center">{broken ? "The skill tree can't be read in this version" : "Waiting for the skill tree"}</p>;
  // The game does not open its skill tree before that either.
  if (ori?.level === 0) return <p className="page shade grid place-items-center">The skill tree opens at level 1</p>;
  const all = tree.lanes.flatMap((lane) => lane.skills.map((skill) => ({ skill, lane: lanes[lane.kind] })));
  const learned = have && all.filter(({ skill }) => stateOf(skill, have) === "have").length;
  const chosen = all.find(({ skill }) => skill.id === open);
  const cost = chosen && costOf(chosen.skill, ori?.hard);
  const state = chosen && stateOf(chosen.skill, have);
  return (
    <div className="absolute inset-0 flex flex-col pt-2">
      <header className="shade beside flex items-center justify-between px-3">
        <p className="flex items-center gap-2 leading-none">
          <Icon art={art} texture="abilityPointIcon" glyph="cell" className="h-[34px] w-[34px]" />
          <b className="text-[26px] font-extrabold text-accent">{ori?.points ?? "–"}</b>
          <span className="text-[17px]">{ori?.points === 1 ? "point" : "points"} to spend</span>
        </p>
        <p className="text-[16px] text-muted">{learned === undefined ? "" : `${learned} of ${all.length} learned`}</p>
      </header>
      <div className="beside flex flex-1 flex-col items-center justify-evenly px-0.5 pb-5 pt-2">
        {tree.lanes.map((lane, i) => {
          const { name, light } = lanes[lane.kind];
          return (
            <section key={lane.kind} aria-label={name} className="branch w-full" style={light as React.CSSProperties}>
              <Bough seed={i * 7 + 3} learned={lane.skills.filter((s) => stateOf(s, have) === "have").length} />
              <b className="shade">{name}</b>
              {lane.skills.map((skill) => {
                const now = stateOf(skill, have);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    aria-label={plain(skill.name)}
                    aria-pressed={open === skill.id}
                    onClick={() => setOpen(open === skill.id ? undefined : skill.id)}
                    className="skill"
                  >
                    <span className={`orb ${now === "have" ? "" : now === "open" ? "orb-open" : "orb-shut"} ${open === skill.id ? "orb-chosen" : ""}`}>
                      <Icon art={art} texture={skillTextures[skill.id]} glyph="light" letter={plain(skill.name)} className="h-[37px] w-[37px] text-[12px]" />
                    </span>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
      <Ground className="detail">
        {chosen ? (
          <>
            <span className={`orb !h-[78px] !w-[78px] ${state === "have" ? "" : "orb-open"}`} style={chosen.lane.light as React.CSSProperties}>
              <Icon
                art={art}
                texture={skillTextures[chosen.skill.id]}
                glyph="light"
                letter={plain(chosen.skill.name)}
                className="h-[66px] w-[66px] text-[22px]"
              />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[19px] leading-tight">{plain(chosen.skill.name)}</h2>
              <p className="line-clamp-2 text-[17px] leading-tight">{plain(chosen.skill.text)}</p>
              <div className="mt-0.5 flex min-h-[26px] flex-wrap items-center gap-x-3 text-[16px] leading-tight text-muted">
                {state === "have" ? (
                  <span className="text-accent">Learned</span>
                ) : (
                  <>
                    <span className={ori?.points !== undefined && ori.points >= cost! ? "text-accent" : ""}>{points(cost!)}</span>
                    {needsOf(chosen.skill, tree, have).map(({ id, name, met }, i) => (
                      <span key={id} className={`flex items-center gap-1.5 ${met ? "" : "text-ink"}`}>
                        {i === 0 && <span className="text-muted">needs</span>}
                        <Icon
                          art={art}
                          texture={skillTextures[id] ?? moves[id]?.texture}
                          glyph="light"
                          letter={plain(name)}
                          className="h-[26px] w-[26px] text-[17px]"
                        />
                        {plain(name)}
                        {met && " ✓"}
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className="w-full text-center text-muted">Tap a skill to see what it does and what it costs</p>
        )}
      </Ground>
    </div>
  );
}
