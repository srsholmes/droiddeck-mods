import type { Art } from "../art/use-art.ts";
import { inOrder, kindWord, type Quest } from "../logic/quests.ts";
import { Icon } from "../parts/icon.tsx";

const pictures = { 0: "MainQuestSpiritTreeIcon", 1: "uiQuestObject1MapIcon", 2: "legendNPC" } as const;

/** Quests under way, in the game's own words. */
export function QuestsScreen({ art, list }: { art: Art; list: Quest[] | undefined }) {
  if (!list?.length)
    return (
      <div className="page grid place-content-center justify-items-center gap-4 text-center">
        <span className="medal h-[92px] w-[92px]">
          <Icon art={art} texture="uiQuestObject1MapIcon" glyph="quest" className="h-[60px] w-[60px]" />
        </span>
        <p className="name shade">{list ? "Nobody needs you right now" : "Waiting for your quests"}</p>
      </div>
    );
  return (
    <ul className="scroll page flex flex-col gap-5 px-4 py-5">
      {inOrder(list).map((q, i) => (
        <li key={`${q.name}-${i}`} className="flex items-center gap-4">
          <span className={`medal ${q.followed ? "medal-gold h-[84px] w-[84px]" : "ml-[14px] mr-[14px] h-[56px] w-[56px]"}`}>
            <Icon
              art={art}
              texture={pictures[q.kind]}
              glyph={q.kind === 2 ? "person" : "quest"}
              className={q.followed ? "h-[62px] w-[62px]" : "h-[40px] w-[40px]"}
            />
          </span>
          <div className="shade min-w-0">
            <p className={`text-[15px] ${q.followed ? "font-extrabold text-accent" : "text-muted"}`}>{kindWord(q)}</p>
            <h2 className={`font-display leading-tight ${q.followed ? "text-[23px]" : "text-[19px]"}`}>{q.name}</h2>
            {q.text && <p className="mt-0.5 text-[17px] leading-snug">{q.text}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
