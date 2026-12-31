import { useState } from "react";
import { useTopic } from "../companion.ts";
import { isIdle, tell } from "../logic/gambits.ts";
import { known } from "../logic/party.ts";
import { useLibrary } from "../parts/art.tsx";
import { Nothing } from "../parts/nothing.tsx";
import { PeopleTabs } from "../parts/people.tsx";

const SETS = ["I", "II", "III"];

/** Everyone's lines in the order the game goes through them. It tells what is there, not what would be better. */
export function GambitsScreen() {
  const members = useTopic("gambits")?.members;
  const party = useTopic("party")?.members;
  const leader = party?.find((m) => m.leader)?.id;
  const build = useTopic("build");
  const items = build?.items;
  const names = useLibrary()?.names;
  const [chosen, choose] = useState<number>();
  const [other, look] = useState<{ id: number; set: number }>();
  const ids = known(members?.map((m) => m.id) ?? [], build?.members, party);
  const who = [chosen, leader, ids[0]].find((id) => id !== undefined && ids.includes(id));
  const open = members?.find((m) => m.id === who);
  if (!open) return <Nothing title="No gambits yet" text="They show here once the story has given you gambits." />;
  const set = other?.id === open.id ? other.set : (open.active ?? 0);
  const lines = open.sets[set]?.lines.map((l) => tell(l, names, items)) ?? [];
  return (
    <main className="absolute inset-0 flex flex-col gap-2.5 p-2.5">
      <PeopleTabs ids={ids} open={open.id} names={names} onOpen={choose} />
      <section className="plate flex min-h-0 flex-1 flex-col px-2 py-1.5">
        <div className="flex items-center gap-1.5 px-1.5">
          <h1 className="title struck flex-1 text-[21px]">Gambits</h1>
          {open.sets.map((_, i) => (
            <button
              key={SETS[i]}
              type="button"
              aria-label={`Set ${i + 1}`}
              aria-pressed={i === set}
              onClick={() => look({ id: open.id, set: i })}
              className={`press min-h-touch min-w-[58px] ${i === set ? "text-accent" : "soft"}`}
            >
              <span className="title block text-[20px] leading-[20px]">{SETS[i]}</span>
              <span className="block h-[14px] text-[15px] leading-[14px]">{i === open.active ? "in use" : ""}</span>
            </button>
          ))}
        </div>
        <div className="line mb-0.5 mt-1" />
        {lines.length ? (
          <ol className="scroll fades min-h-0 flex-1">
            {lines.map((l) => (
              <li
                key={l.slot}
                className={`flex min-h-[36px] items-center gap-2.5 border-b border-[#c9995022] px-1.5 py-1 leading-[20px] ${l.on ? "" : "opacity-55"}`}
              >
                <span className="title w-6 shrink-0 text-center text-[17px] text-accent">{l.slot + 1}</span>
                <span className="soft min-w-0 flex-[1.15] text-[18px]">{l.when}</span>
                <span className="min-w-0 flex-1">{l.act}</span>
                <span className="w-[74px] shrink-0 text-right text-[17px]">
                  {!l.on ? (
                    <span className="soft">off</span>
                  ) : isIdle(l) ? (
                    <span className="text-danger">none left</span>
                  ) : l.left !== undefined ? (
                    <span className="text-good">{l.left} left</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="soft grid flex-1 place-items-center">This set is empty.</p>
        )}
      </section>
    </main>
  );
}
