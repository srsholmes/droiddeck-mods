import { clock, fraction } from "@mods/ui";
import { HEART, MATERIAL } from "../art/art.ts";
import type { Offers, Run } from "../logic/offer.ts";
import { Picture } from "./picture.tsx";

/** Where the run is, and what the player has: above every screen of a run. */
export function TopLine({ run, offers }: { run: Run; offers: Offers | undefined }) {
  const [big, small] = headline(run, offers);
  const weak = run.hp !== undefined && run.maxHp !== undefined && run.phase === "wave" && fraction(run.hp, run.maxHp) <= 0.35;
  return (
    <header className="outlined flex h-[46px] shrink-0 items-center gap-3 whitespace-nowrap px-3 pt-1 leading-none">
      <p className="flex min-w-0 items-baseline gap-2">
        <b className={`font-extrabold tabular-nums ${run.phase === "wave" ? "text-[27px]" : "text-[21px]"}`}>{big}</b>
        <span className="truncate text-[15px] text-muted">{small}</span>
      </p>
      {run.hp !== undefined && run.maxHp !== undefined && (
        <span className={`flex items-center gap-1 text-[20px] font-extrabold tabular-nums ${weak ? "bad" : ""}`}>
          <Picture path={HEART} className="h-6 w-6" instead={<span className="text-[15px] text-muted">HP</span>} />
          <span>
            {run.hp}
            <span className="text-[15px] text-muted">/{run.maxHp}</span>
          </span>
        </span>
      )}
      {run.level !== undefined && offers?.kind !== "level" && (
        <span className="text-[19px] font-extrabold portrait:hidden">
          <span className="text-[15px] text-muted">Level</span> {run.level}
        </span>
      )}
      {run.materials !== undefined && (
        <span className={`ml-auto flex items-center gap-1 font-extrabold tabular-nums ${run.materials > 99999 ? "text-[19px]" : "text-[25px]"}`}>
          <Picture path={MATERIAL} className="h-7 w-7" instead={<span className="text-[15px] text-muted">Materials</span>} />
          {run.materials}
        </span>
      )}
    </header>
  );
}

function headline(run: Run, offers: Offers | undefined): [string, string] {
  const of = run.waves !== undefined && !run.endless ? ` of ${run.waves}` : "";
  const wave = run.wave === undefined ? "" : `wave ${run.wave}${of}`;
  const player = run.coop ? "Player 1, " : "";
  if (run.phase === "shop") return ["Shop", run.wave === undefined ? "" : `${player}before wave ${run.wave}`];
  if (run.phase === "choice") {
    if (!offers || offers.kind === "none") return ["Wave over", wave];
    const level = offers.kind === "level";
    const more = (offers.more ?? 1) - 1;
    return [
      level ? (offers.level === undefined ? "Level up" : `Level ${offers.level}`) : "Crate",
      player + (more > 0 ? `${more} more to come` : `after ${wave}`),
    ];
  }
  return run.left === undefined ? [`Wave ${run.wave ?? ""}`, player ? "Player 1" : of.trim()] : [clock(run.left), player + wave];
}
