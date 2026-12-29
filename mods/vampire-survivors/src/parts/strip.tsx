import { clock } from "../logic/chests.ts";
import type { Run } from "../logic/gear.ts";

const short = (n: number) => (n < 100_000 ? String(n) : n < 10_000_000 ? `${Math.floor(n / 1000)}k` : `${Math.floor(n / 1_000_000)}M`);

/** Time, level, kills, gold. What the game does not say is left out. */
export function Strip({ run }: { run: Run }) {
  return (
    <p className="shade flex shrink-0 items-baseline gap-4 whitespace-nowrap px-1 text-[16px] text-muted">
      {run.time !== undefined && <b className="text-[23px] leading-none text-ink">{clock(run.time)}</b>}
      {run.level !== undefined && <span className="text-ink">Lv {run.level}</span>}
      {run.kills !== undefined && <span>{short(run.kills)} kills</span>}
      {run.gold !== undefined && <span>{short(run.gold)} gold</span>}
    </p>
  );
}
