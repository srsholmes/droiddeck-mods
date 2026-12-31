import type { TopicData } from "@mods/kit";
import { useState } from "react";
import { firstPower, levels, powers, type Level, type Power } from "../logic/powers.ts";
import { Picture, useWords } from "../parts/art.tsx";
import { Detail } from "../parts/detail.tsx";
import type { protocol } from "../protocol.ts";
import { MessageScreen } from "./message.tsx";

const runes = (n: number) => `${n} ${n === 1 ? "rune" : "runes"}`;

/** Every power with its level, and what the tapped one does. */
export function PowersScreen({ list, carried }: { list: TopicData<typeof protocol, "powers">["list"]; carried: number | undefined }) {
  const words = useWords();
  const [tapped, tap] = useState<string>();
  const all = powers(list, words);
  const open = all.find((p) => p.id === tapped) ?? firstPower(all);
  if (!open || all.every((p) => p.level === 0)) return <MessageScreen title="No powers yet" text="Once you have some, this says what each of them does." />;
  const { now, next } = levels(open, words);
  return (
    <main className="flex h-full flex-col gap-1 px-2 pt-2">
      <div className="grid shrink-0 grid-cols-5 gap-x-1 gap-y-0.5">
        {all.map((p) => (
          <Tile key={p.id} power={p} open={p === open} onTap={() => tap(p.id)} />
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <Detail
          key={open.id}
          title={open.name}
          note={open.level > 0 ? (open.mana ? `${open.mana} mana` : open.active ? "" : "Always on") : carried === undefined ? "" : `You have ${runes(carried)}`}
        >
          {now && <Says level={now} />}
          {next && <Says level={next} later={now !== undefined} />}
        </Detail>
      </div>
    </main>
  );
}

function Says({ level, later = false }: { level: Level; later?: boolean }) {
  return (
    <p className={`pt-1 ${later ? "opacity-80" : ""}`}>
      <b className="font-display text-[20px]">
        {level.title}
        {level.cost !== undefined && ` · ${runes(level.cost)}`}
      </b>
      {level.text && <span className="pl-2">{level.text}</span>}
    </p>
  );
}

function Tile({ power, open, onTap }: { power: Power; open: boolean; onTap: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={open}
      aria-label={`${power.name}, ${power.level ? `level ${power.level}` : "not learnt"}`}
      onClick={onTap}
      className={`tile flex h-[86px] flex-col items-center justify-center gap-px px-0 portrait:h-[112px] ${open ? "tile-open" : ""} ${power.level ? "" : "text-muted"}`}
    >
      <Picture kind="power" name={power.picture} label={power.name} size={48} className={power.level ? "" : "opacity-35"} />
      <span className="whitespace-nowrap text-center font-display text-[15px] leading-[18px] portrait:whitespace-normal portrait:text-[16px] portrait:leading-[16px]">
        {power.name}
      </span>
      <span className="flex gap-1.5 pt-0.5">
        {[1, 2].map((n) => (
          <i key={n} className={`pip ${power.level >= n ? "pip-on" : ""}`} />
        ))}
      </span>
    </button>
  );
}
