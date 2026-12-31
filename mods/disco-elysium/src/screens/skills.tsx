import type { TopicData } from "@mods/kit";
import { useState } from "react";
import { wall } from "../art/grounds.ts";
import { usePicture } from "../art/library.ts";
import { portraits } from "../data/portraits.ts";
import { attributeOf, attributes, breakable, skills, SKILLS_PER_ATTRIBUTE } from "../data/skills.ts";
import { reasons, shift, type Skill } from "../logic/skill.ts";
import { Empty, type Trouble } from "../parts/empty.tsx";
import type { protocol } from "../protocol.ts";

/** All 24 voices at once, a row for each attribute. Tapping one says where its number comes from. */
export function SkillsScreen({ sheet, trouble }: { sheet: TopicData<typeof protocol, "sheet"> | undefined; trouble: Trouble }) {
  const [shown, setShown] = useState<number>();
  if (trouble) return <Empty {...trouble} />;
  if (!sheet) return <Empty title="Reading the character sheet" />;
  if (shown !== undefined) return <Why index={shown} skill={sheet.skills[shown] ?? {}} onBack={() => setShown(undefined)} />;
  return (
    <main className="grid min-h-0 flex-1 grid-rows-4 gap-[3px] p-[3px]">
      {attributes.map((a, row) => (
        <section key={a.key} aria-label={a.name} className="grid min-h-0 grid-cols-[38px_repeat(6,minmax(0,1fr))] gap-[3px]">
          <h2 className="shade grid content-center justify-items-center" style={{ color: a.colour }}>
            <span className="number text-[30px]">{sheet.attributes[row] ?? "?"}</span>
            <span className="label text-[15px]">{a.key === "FYS" ? "PHY" : a.key}</span>
          </h2>
          {skills.slice(row * SKILLS_PER_ATTRIBUTE, (row + 1) * SKILLS_PER_ATTRIBUTE).map((s, i) => {
            const index = row * SKILLS_PER_ATTRIBUTE + i;
            return <Portrait key={s.key} index={index} skill={sheet.skills[index] ?? {}} onTap={() => setShown(index)} />;
          })}
        </section>
      ))}
    </main>
  );
}

/** Its portrait, or its piece of the wall the six of an attribute hang on. */
function useFace(index: number) {
  const key = skills[index]!.key;
  const picture = usePicture(`skill:${key}`);
  if (picture) return { backgroundImage: `url(${picture})`, backgroundPosition: `50% ${portraits[key]!.at}%` };
  return {
    backgroundImage: `url(${wall(Math.floor(index / SKILLS_PER_ATTRIBUTE))})`,
    backgroundSize: "640% 118%",
    backgroundPosition: `${(index % SKILLS_PER_ATTRIBUTE) * 20}% 40%`,
  };
}

function Portrait({ index, skill, onTap }: { index: number; skill: Skill; onTap(): void }) {
  const change = shift(skill);
  const face = useFace(index);
  const crown = usePicture(skill.signature ? "crown" : undefined);
  return (
    <button
      type="button"
      aria-label={skills[index]!.name}
      onClick={onTap}
      className="portrait"
      style={{ ...face, ...(skill.signature ? { boxShadow: "inset 0 0 0 2px #f3d27a" } : {}) }}
    >
      {crown && <img src={crown} alt="" className="absolute left-0 top-0 z-10 h-[30px] w-[30px] portrait:hidden" />}
      <span className="shade absolute right-[6px] top-[4px] z-10 flex items-start gap-[2px]">
        {change !== 0 && (
          <svg viewBox="0 0 10 10" className="mt-[7px] h-[10px] w-[10px]" role="img" aria-label={change > 0 ? "raised" : "lowered"}>
            <path d={change > 0 ? "M5 0 10 10H0z" : "M5 10 0 0h10z"} fill={change > 0 ? "#9fe07a" : "#ff8a70"} />
          </svg>
        )}
        <span className="number text-[29px]">{skill.value ?? "?"}</span>
      </span>
      <span className="label shade absolute bottom-[4px] left-[5px] right-[3px] z-10 text-[13px] normal-case tracking-normal">
        {breakable(skills[index]!.name)}
      </span>
    </button>
  );
}

function Why({ index, skill, onBack }: { index: number; skill: Skill; onBack(): void }) {
  const attribute = attributeOf(index);
  const face = useFace(index);
  const { list, complete } = reasons(index, skill);
  return (
    <main className="flex min-h-0 flex-1 gap-3 p-3">
      <div className="portrait w-[42%] shrink-0" style={face}>
        <span className="number shade absolute bottom-2 left-3 z-10 text-[84px]">{skill.value ?? "?"}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <h1 className="shade min-w-0 flex-1 break-words text-[23px] font-bold leading-tight portrait:text-[19px]" style={{ color: attribute.colour }}>
            {breakable(skills[index]!.name)}
          </h1>
          <button type="button" onClick={onBack} className="label canvas min-h-touch min-w-touch shrink-0 px-4 text-[18px]">
            Back
          </button>
        </div>
        {skill.signature && <p className="label shade text-[16px] text-[#f3d27a]">Signature skill</p>}
        <ul className="scroll shade mt-2">
          {list.map((r, i) => (
            <li key={i} className="flex items-baseline gap-3 border-b border-ink/15 py-[7px] last:border-0">
              <span className={`number w-9 shrink-0 text-right text-[25px] ${r.bad ? "text-danger" : ""}`}>{r.amount}</span>
              <span className="min-w-0 break-words text-[17px] leading-snug">{r.text}</span>
            </li>
          ))}
          {!complete && (
            <li className="py-2 text-[16px] text-muted">
              {list.length ? "Something more counts that is not listed here." : "Where this number comes from could not be read."}
            </li>
          )}
        </ul>
      </div>
    </main>
  );
}
