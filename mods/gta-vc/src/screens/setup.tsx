import type { Check, Hello, Road, Stage } from "@mods/gta-de";
import { RoadLine, Toggle } from "@mods/gta-de/react";
import { Backdrop } from "../parts/drawings.tsx";

interface Props {
  road: Road;
  checks: Check[];
  hello?: Hello;
  stage?: Stage;
  hints: boolean;
  onHints: (on: boolean) => void;
  near: boolean;
  onNear: (on: boolean) => void;
  places: boolean;
  onPlaces: (on: boolean) => void;
}
/** What works, what does not and why; and what the page may give away. */
export function SetupScreen({ road, checks, hello, stage, hints, onHints, near, onNear, places, onPlaces }: Props) {
  const broken = road.live && checks.some((c) => c.state === "no");
  return (
    <main className="absolute inset-0">
      <Backdrop name="T_UI_PauseMenu_bg_BC" />
      <div className="absolute inset-0 flex flex-col gap-2 overflow-y-auto p-3">
        <h1 className="edged text-[31px] leading-none text-white">{broken ? "Not all of it works" : road.title}</h1>
        {road.text && <p className="rounded-xl border-[3px] border-ink bg-ground px-3 py-1.5 text-[17px] font-bold leading-tight">{road.text}</p>}
        <div className="flex items-start gap-3 portrait:flex-col rounded-xl border-[3px] border-ink bg-ground px-3 py-1">
          <RoadLine stops={road.stops} />
          <ul className="min-w-0 flex-1 portrait:w-full text-[17px] leading-tight">
            {checks.map((c) => (
              <li key={c.name} className="flex gap-2 border-b-2 border-ink/20 py-1 last:border-0">
                <span
                  className={`w-4 shrink-0 text-center font-bold ${c.state === "no" ? "text-danger" : c.state === "yes" ? "text-[#0f7f78]" : ""}`}
                  aria-label={c.state === "yes" ? "works" : c.state === "no" ? "does not work" : "not yet"}
                >
                  {c.state === "yes" ? "✓" : c.state === "no" ? "✗" : "·"}
                </span>
                <span className="min-w-0">
                  {c.name}
                  {c.note && <span className="block text-[15px] text-danger">{c.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border-[3px] border-ink bg-ground px-3 py-1">
          <Toggle
            on={hints}
            onChange={onHints}
            title="Hints"
            text="With the police after you, the map points to the nearest Pay 'n' Spray. Also what to do in danger, and what the next packages bring."
          />
          <Toggle on={near} onChange={onNear} title="How far is the nearest package" text="A number on Left. No direction." />
          <Toggle on={places} onChange={onPlaces} title="Packages on the map" text="Spoiler: shows every one that is left." />
        </div>
        <p className="rounded-xl border-[3px] border-ink bg-ground px-3 py-1.5 text-[15px] leading-snug text-muted">
          {stage?.calls !== undefined && `Reading ${stage.calls} times and ${stage.kb} KB a second, slowest ${stage.slowest} ms. `}
          {hello?.build ? `Game ${hello.build}, helper ${hello.helper}. ` : ""}It only reads the game. The log is GTAVCDS/log.txt in the game's folder.
        </p>
      </div>
    </main>
  );
}
