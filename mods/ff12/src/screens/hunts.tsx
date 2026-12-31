import { useState } from "react";
import { useTopic } from "../companion.ts";
import { journal } from "../logic/hunts.ts";
import { useArtFailure, useLibrary } from "../parts/art.tsx";
import { Nothing } from "../parts/nothing.tsx";
import { Sign } from "../parts/sign.tsx";

/** The marks you accepted, and what the game's own journal says about them now. */
export function HuntsScreen() {
  const quests = useTopic("quests");
  const library = useLibrary();
  const failure = useArtFailure();
  const [chosen, choose] = useState<number>();
  if (!library?.hunts.length)
    return (
      <Nothing
        title="The hunt journal isn’t here"
        text={
          library || failure
            ? "It could not be read from the game’s files. Setup says why."
            : "It comes with the game’s files. The first time, copying them takes a moment."
        }
      />
    );
  const entries = journal(library.hunts, quests);
  const open = entries.find((e) => e.quest === chosen) ?? entries[0];
  if (!open) return <Nothing title="No marks accepted" text="Take a bill from a notice board and see the petitioner. The mark is listed here then." />;
  return (
    <main className="absolute inset-0 flex gap-2.5 p-2.5 portrait:flex-col">
      <section className="plate flex min-h-0 flex-[0.8] flex-col px-1 py-1.5">
        <ul className="scroll fades min-h-0 flex-1">
          {entries.map((e, i) => (
            <li key={e.quest}>
              <button
                type="button"
                aria-label={`Mark ${i + 1}`}
                aria-pressed={e === open}
                onClick={() => choose(e.quest)}
                className={`press flex min-h-[50px] w-full items-center gap-2 px-2 text-left ${e === open ? "chosen" : ""}`}
              >
                <Sign of="rail" name="hunts" size={30} className={e.done ? "opacity-40" : ""} />
                <span className="min-w-0 leading-[20px]">
                  <span className={e.done ? "soft" : ""}>{e.title ?? "A mark"}</span>
                  {e.done && <span className="soft block text-[15px] leading-[15px]">done</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {/* the bill itself, on paper */}
      <section className="relative min-h-0 min-w-0 flex-[1.3]">
        <div className="parchment absolute -inset-1" />
        <div className="absolute inset-0 flex flex-col px-6 py-5 text-[rgb(var(--sepia))]">
          <h1 className="title text-[24px] leading-[28px]">{open.title ?? "A mark"}</h1>
          <div className="my-2 h-px bg-[#5a30127a]" />
          <p className="scroll fades min-h-0 flex-1 whitespace-pre-line text-[20px] leading-[25px]">
            {open.page ?? "The journal’s text can’t be shown here. The game has it under Clan Primer, Hunts."}
          </p>
          {open.done && <p className="title -rotate-6 self-end text-[24px] text-[#a03018]">Done</p>}
        </div>
      </section>
    </main>
  );
}
