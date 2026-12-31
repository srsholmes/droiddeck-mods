import type { TopicData } from "@mods/kit";
import { digits, full, low } from "../logic/gauge.ts";
import type { protocol } from "../protocol.ts";
import { useArt } from "./art.tsx";
import type { Piece } from "./pieces.ts";

type Vitals = TopicData<typeof protocol, "vitals">;

function Tube({ what, n, most }: { what: "health" | "eve"; n: number | undefined; most: number | undefined }) {
  const [tube, fluid, glass] = [useArt("tube"), useArt(what), useArt("glass")];
  return (
    <div className="tube" style={tube} aria-label={what === "health" ? "Health" : "EVE"}>
      {n !== undefined && (
        <span className={`fluid ${what === "health" ? "fluid-health" : "fluid-eve"}`} style={{ ...fluid, width: `${full(n, most) * 100}%` }} />
      )}
      <span className="glass" style={glass} />
      <b className={`absolute right-2 top-0 text-[18px] leading-[27px] ${n !== undefined && low(n, most) ? "text-danger" : ""}`}>{n ?? "?"}</b>
    </div>
  );
}
/** One of the game's counters. Its windows are at `at`, in hundredths of its width. */
function Counter({ piece, label, n, at, className }: { piece: Piece; label: string; n: number | undefined; at: readonly number[]; className: string }) {
  const cells = n === undefined ? undefined : digits(n, at.length);
  return (
    <div className={`counter ${className}`} style={useArt(piece)} aria-label={label}>
      {cells ? (
        cells.map((c, i) => (
          <b key={at[i]} style={{ left: `${at[i]}%` }}>
            {c.trim()}
          </b>
        ))
      ) : (
        <b style={{ left: `${(at[0]! + at.at(-1)!) / 2}%` }}>{n ?? "?"}</b>
      )}
    </div>
  );
}

/** What is left, always in sight: the game's own gauges with first aid kits and EVE hypos in the two wheels, dollars and ADAM. */
export function Belt({ vitals, kits }: { vitals: Vitals; kits: TopicData<typeof protocol, "kits"> | undefined }) {
  return (
    <footer className="relative z-10 flex h-[84px] shrink-0 items-center gap-1 px-1.5">
      <div className="wheels" style={useArt("wheels")}>
        <b style={{ left: "55%", top: "30.5%" }} aria-label="First aid kits">
          {kits?.firstAid ?? "?"}
        </b>
        <b style={{ left: "38%", top: "71%" }} aria-label="EVE hypos">
          {kits?.eve ?? "?"}
        </b>
      </div>
      <div className="-ml-4 min-w-0 flex-1">
        <Tube what="health" n={vitals.health} most={vitals.maxHealth} />
        <Tube what="eve" n={vitals.eve} most={vitals.maxEve} />
      </div>
      <Counter piece="dollars" label="Dollars" n={vitals.dollars} at={[23.5, 50, 73]} className="dollars" />
      <Counter piece="adam" label="ADAM" n={vitals.adam} at={[32.5, 47.5, 62.5, 76.5]} className="adam" />
    </footer>
  );
}
