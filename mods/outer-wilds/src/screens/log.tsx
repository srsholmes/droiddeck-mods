import { useState } from "react";
import { looseEnds } from "../logic/log.ts";
import type { Log } from "../protocol.ts";
import { Card } from "./card.tsx";
import { LooseEnds, PlanetPage } from "./lists.tsx";
import { RumourMap } from "./rumour-map.tsx";

type View = "map" | "planets" | "ends";
const VIEWS: [View, string][] = [
  ["map", "Map"],
  ["planets", "Planets"],
  ["ends", "Loose ends"],
];

/** The ship log in three ways. A tapped card opens over whichever is showing. */
export function LogScreen({ log, planet }: { log: Log; planet: string | undefined }) {
  const [view, setView] = useState<View>(planet ? "planets" : "map");
  const [open, setOpen] = useState<string>();
  const card = log.entries.find((e) => e.id === open);
  return (
    <div className="relative h-full">
      {card && (
        <div className="absolute inset-0">
          <Card key={card.id} log={log} entry={card} onOpen={setOpen} onClose={() => setOpen(undefined)} />
        </div>
      )}
      {/* Stays there under a card, so that closing it leads back to the same place. */}
      <div className={`flex h-full flex-col ${card ? "invisible" : ""}`}>
        <div className="flex h-11 shrink-0 justify-center gap-3" role="tablist">
          {VIEWS.map(([key, name]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={`shade-text px-4 text-[17px] ${view === key ? "font-bold text-accent" : ""}`}
            >
              <span className={`border-b-2 pb-1 ${view === key ? "border-accent" : "border-transparent"}`}>{name}</span>
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1">
          {view === "map" ? (
            <RumourMap log={log} onOpen={setOpen} />
          ) : view === "planets" ? (
            <PlanetPage log={log} first={planet} onOpen={setOpen} />
          ) : (
            <LooseEnds ends={looseEnds(log.entries, log.moreText)} bodies={log.bodies} onOpen={setOpen} />
          )}
        </div>
      </div>
    </div>
  );
}
