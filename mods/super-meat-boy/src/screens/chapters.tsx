import { bandages, percent, rowsOf, type Facts, type Progress, type Row } from "../logic/save.ts";
import { APlus, Bandage, Lock } from "../parts/icons.tsx";
import { Scene } from "../parts/scene.tsx";

/** The totals, then a window onto each chapter. A tap opens its levels. */
export function ChaptersScreen({ progress, facts, onOpen }: { progress: Progress; facts: Facts | undefined; onOpen: (chapter: number) => void }) {
  return (
    <main className="grid min-h-0 flex-1 grid-cols-2 grid-rows-4 gap-[6px] p-2 portrait:grid-cols-1 portrait:grid-rows-8">
      <section className="shade flex min-w-0 items-center gap-3 px-3">
        <p className="text-[42px] leading-none">{percent(progress)}%</p>
        <div className="min-w-0 text-[18px] leading-snug">
          <p className="truncate">{progress.deaths.toLocaleString("en")} deaths</p>
          <p className="flex items-center gap-2">
            <Bandage className="h-[19px] w-[19px]" />
            {bandages(progress)}
            <span className="-ml-2 text-muted">/100</span>
          </p>
        </div>
      </section>
      {rowsOf(progress, facts).map((row) => (
        <Window key={row.chapter} row={row} onOpen={() => onOpen(row.chapter)} />
      ))}
    </main>
  );
}

function Window({ row, onOpen }: { row: Row; onOpen: () => void }) {
  if (!row.open)
    return (
      <div className="shade flex min-w-0 items-center gap-3 px-3 text-muted">
        <span className="text-[30px]">{row.chapter}</span>
        <Lock className="h-5 w-5 shrink-0" />
        <span className="truncate text-[19px]">Not open yet</span>
      </div>
    );
  return (
    <button type="button" aria-label={row.name} onClick={onOpen} className="window relative min-h-touch min-w-0 overflow-hidden text-left">
      <Scene chapter={row.chapter} dark={false} />
      <span className="window-shade absolute inset-0" />
      <span className="absolute inset-x-3 top-[7px] portrait:top-[3px] flex items-baseline justify-between gap-2">
        <span className="truncate text-[22px] leading-tight">{row.name}</span>
        {row.boss && <span className={`shrink-0 text-[16px] ${row.boss === "beaten" ? "text-blood" : "text-ink/80"}`}>{BOSS[row.boss]}</span>}
      </span>
      <span className="absolute inset-x-3 bottom-[8px] flex items-center justify-between gap-2 whitespace-nowrap text-[18px] portrait:bottom-[5px] leading-none">
        <span>
          {row.light}
          <span className="text-ink/70">/{row.size}</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="moon" />
          {row.dark}
          <span className="-ml-1 text-ink/70">/{row.size}</span>
        </span>
        {row.aPlus !== undefined && (
          <span className="flex items-center gap-1 text-gold">
            <APlus className="h-[17px] w-[20px]" />
            {row.aPlus}
          </span>
        )}
        {row.bandages && (
          <span className="flex items-center gap-1">
            <Bandage className="h-[18px] w-[18px]" />
            {row.bandages.got}
          </span>
        )}
      </span>
    </button>
  );
}
const BOSS = { beaten: "Boss beaten", open: "Boss open", shut: "Boss shut" };
