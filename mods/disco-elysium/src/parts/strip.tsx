import type { TopicData } from "@mods/kit";
import { money, timeOfDay } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

type Now = TopicData<typeof protocol, "now">;

/** What is asked for most, on every page: when it is, how he is doing, and what is in the pocket. */
export function Strip({ now, dim }: { now: Now; dim: boolean }) {
  return (
    <header className={`strip shade ${dim ? "opacity-50" : ""}`}>
      {now.minutes !== undefined && <span className="number text-[28px]">{timeOfDay(now.minutes)}</span>}
      {now.day !== undefined && <span className="label text-[17px] text-muted">Day {now.day}</span>}
      <span className="flex-1" />
      {now.health && <Pips name="Health" meter={now.health} colour="#dc4c4c" />}
      {now.morale && <Pips name="Morale" meter={now.morale} colour="#5a9bd0" />}
      {now.money !== undefined && (
        <span className="number text-[22px]">
          {money(now.money)} <span className="label text-[14px] text-muted">reál</span>
        </span>
      )}
    </header>
  );
}

const MOST_PIPS = 8;

function Pips({ name, meter: [left, most], colour }: { name: string; meter: [number, number]; colour: string }) {
  return (
    <span role="img" aria-label={`${name} ${left} of ${most}`} className="flex items-center gap-[2px]">
      <span className="number mr-1 text-[22px]" style={{ color: colour }}>
        {left}
      </span>
      {most <= MOST_PIPS ? (
        Array.from({ length: most }, (_, i) => <span key={i} className={`pip ${i < left ? "" : "pip-gone"}`} style={{ background: colour }} />)
      ) : (
        <span className="label text-[15px] text-muted">of {most}</span>
      )}
    </span>
  );
}
