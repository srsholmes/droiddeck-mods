import { useEffect, useRef, useState } from "react";
import type { Stats } from "../logic/offer.ts";
import { changed, shown, type Stat } from "../logic/stat.ts";
import { Picture } from "../parts/picture.tsx";
import { Words } from "../parts/words.tsx";

/** Every stat at once. A tap says what one does at its value, in the game's own words. */
export function StatsScreen({ stats }: { stats: Stats }) {
  const [open, setOpen] = useState<string>();
  const chosen = stats.primary.find((stat) => stat.key === open);
  const others = changed(stats.secondary);
  return (
    <main className="flex h-full flex-col">
      <div className="scroll min-h-0 flex-1 px-2.5 pb-2 pt-1.5">
        <div className="grid grid-cols-4 gap-2 portrait:grid-cols-3">
          {stats.primary.map((stat) => (
            <Tile key={stat.key} stat={stat} chosen={stat.key === open} onTap={() => setOpen(stat.key === open ? undefined : stat.key)} />
          ))}
        </div>
        {others.length > 0 && (
          <>
            <h2 className="outlined px-1 pb-1 pt-2 text-[16px] font-extrabold">Everything else</h2>
            <dl className="board grid grid-cols-2 gap-x-6 px-3.5 py-1.5">
              {others.map(({ key, name, value, less }) => (
                <div key={key} className="flex min-h-[31px] min-w-0 items-center justify-between gap-2 border-b border-white/10 text-[15px] leading-none">
                  <dt className="broken min-w-0">{name}</dt>
                  <dd className={`outlined text-[19px] font-extrabold tabular-nums ${value > 0 !== (less ?? false) ? "good" : "bad"}`}>{value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
      {chosen?.info && (
        <button
          type="button"
          onClick={() => setOpen(undefined)}
          className="bone mx-2.5 mb-1.5 flex max-h-[45%] shrink-0 overflow-y-auto min-h-[58px] gap-3 [&>*]:my-auto px-3.5 py-2 text-left text-[18px] font-bold leading-tight"
        >
          <Picture path={chosen.icon} className="h-8 w-8" />
          <Words text={chosen.info} />
        </button>
      )}
    </main>
  );
}

function Tile({ stat, chosen, onTap }: { stat: Stat; chosen: boolean; onTap: () => void }) {
  const { text, colour } = shown(stat);
  const tile = useRef<HTMLButtonElement>(null);
  // The sentence takes room at the bottom, and may have covered it.
  useEffect(() => {
    if (chosen) tile.current?.scrollIntoView({ block: "nearest" });
  }, [chosen]);
  const digits = text.length + String(stat.cap ?? "").length;
  return (
    <button
      ref={tile}
      type="button"
      aria-label={stat.name}
      aria-pressed={chosen}
      onClick={onTap}
      className={`board h-[58px] px-2 pb-1 pt-0.5 text-left ${chosen ? "chosen" : ""}`}
    >
      <span className="flex h-[31px] items-center justify-between leading-none">
        <Picture path={stat.icon} className="h-[30px] w-[30px]" instead={<i />} />
        <b
          className={`outlined font-extrabold tabular-nums ${digits > 7 ? "text-[17px] [font-stretch:55%]" : digits > 3 ? "text-[24px] [font-stretch:62%]" : "text-[27px]"}`}
          style={{ color: colour }}
        >
          {text}
          {stat.cap !== undefined && <span className="text-[15px] text-muted">/{stat.cap}</span>}
        </b>
      </span>
      <span className="block truncate text-[14px] leading-tight [font-stretch:68%]">{stat.name}</span>
    </button>
  );
}
