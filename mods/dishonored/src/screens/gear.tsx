import type { TopicData } from "@mods/kit";
import { useState } from "react";
import { shelves, type Item } from "../logic/gear.ts";
import { Picture, useWords } from "../parts/art.tsx";
import { Detail } from "../parts/detail.tsx";
import type { protocol } from "../protocol.ts";
import { MessageScreen } from "./message.tsx";

interface Props {
  gear: TopicData<typeof protocol, "gear">;
  vitals: TopicData<typeof protocol, "vitals"> | undefined;
}

/** What is carried, and what the tapped thing is for. */
export function GearScreen({ gear, vitals }: Props) {
  const list = shelves(gear, { health: vitals?.healthElixirs, mana: vitals?.manaElixirs }, useWords());
  const [tapped, tap] = useState<string>();
  const all = list.flatMap((s) => s.items);
  const open = all.find((i) => i.key === tapped) ?? all[0];
  if (!open) return <MessageScreen title="Empty pockets" text="What you pick up is listed here." />;
  return (
    <main className="flex h-full flex-col">
      <div className="scroll fade min-h-0 flex-1 px-3 pb-6 pt-2">
        {list.map((s) => (
          <section key={s.title}>
            <h2 className="pb-1 pt-1 font-display text-[19px] uppercase leading-[22px] text-muted">{s.title}</h2>
            <div className="grid grid-cols-6 gap-1 portrait:grid-cols-4">
              {s.items.map((i) => (
                <Tile key={i.key} item={i} open={i === open} onTap={() => tap(i.key)} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="flex max-h-[132px] shrink-0 flex-col px-2">
        <Detail key={open.key} title={open.name} note={open.of !== undefined ? `${open.n} of ${open.of}` : open.n === undefined ? undefined : String(open.n)}>
          <p className="pt-1">{open.text ?? "The game says nothing more about it."}</p>
        </Detail>
      </div>
    </main>
  );
}

function Tile({ item, open, onTap }: { item: Item; open: boolean; onTap: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-label={item.n === undefined ? item.name : `${item.name}: ${item.n}`}
      onClick={onTap}
      className={`tile relative flex h-[78px] items-center justify-center ${open ? "tile-open" : ""}`}
    >
      <Picture kind="item" name={item.icon} label={item.name} size={66} className={item.n === 0 ? "opacity-35" : ""} />
      {item.n !== undefined && (
        <b data-over className="absolute bottom-0.5 right-1 bg-ground/80 px-1.5 font-display text-[22px] leading-[24px]">
          {item.n}
        </b>
      )}
    </button>
  );
}
