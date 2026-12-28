import type { Check, Hello, Road, Stage } from "@mods/gta-de";
import { RoadLine, Toggle } from "@mods/gta-de/react";
import { Painting } from "../parts/pictures.tsx";

/** Before the game is there: what it waits for, over a painting. */
export function WaitScreen({ road }: { road: Road }) {
  return (
    <main className="relative h-full">
      <Painting name="T_SA-LOADING-7_BC" at="40% 50%" />
      <div className="relative flex h-full flex-col justify-between gap-2 p-3">
        <div>
          <h1 className="on-paper font-display text-[38px] leading-none">{road.title}</h1>
          <p className="on-paper mt-2 text-lg font-bold leading-tight">{road.text}</p>
        </div>
        <div className="self-start border-[3px] border-ink bg-ground py-1 pl-2 pr-5">
          <RoadLine stops={road.stops} />
        </div>
      </div>
    </main>
  );
}

interface Props {
  road: Road;
  checks: Check[];
  hello?: Hello;
  stage?: Stage;
  hints: boolean;
  onHints: (on: boolean) => void;
}

/** What works, what does not and why, what the reading costs, and whether the page may give advice. */
export function SetupScreen({ road, checks, hello, stage, hints, onHints }: Props) {
  const some = road.live && checks.some((c) => c.state === "no");
  return (
    <main className="flex h-full flex-col gap-2 overflow-y-auto bg-[linear-gradient(100deg,rgb(var(--sage)),rgb(var(--ground))_60%)] p-3">
      <h1 className="font-display text-[34px] leading-none">{some ? "It runs, not all of it" : road.title}</h1>
      {road.text && <p className="text-lg leading-tight">{road.text}</p>}
      <div className="flex gap-4 portrait:flex-col">
        <RoadLine stops={road.stops} />
        <ul className="min-w-0 flex-1">
          {checks.map((c) => (
            <li key={c.name} className="flex items-baseline gap-2 border-b-2 border-ink/20 py-1 text-lg leading-tight">
              <span
                aria-label={c.state === "yes" ? "works" : c.state === "no" ? "does not work" : "not yet"}
                className={`w-5 shrink-0 text-center font-bold ${c.state === "no" ? "text-danger" : ""}`}
              >
                {c.state === "yes" ? "✓" : c.state === "no" ? "✗" : "·"}
              </span>
              <span>
                {c.name}
                {c.note && <span className="block text-base text-danger">{c.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-[3px] border-ink bg-panel px-3">
        <Toggle on={hints} onChange={onHints} title="Hints" text="With the police after you, the map points to the nearest Pay 'n' Spray." />
      </div>
      <footer className="mt-auto text-base leading-snug text-muted">
        {stage?.calls !== undefined && (
          <p>
            Reading: {stage.calls} times and {stage.kb} KB a second, the slowest took {stage.slowest} ms.
          </p>
        )}
        <p>{hello?.build ? `Game ${hello.build}, helper ${hello.helper}. ` : ""}It only reads the game. The log is GTASADS/log.txt in the game's folder.</p>
      </footer>
    </main>
  );
}
