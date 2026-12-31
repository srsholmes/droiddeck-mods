import { useState } from "react";
import { chapterOf } from "../data/chapters.ts";
import { BOSS, DARK, LIGHT, numberOf, samePlace, type Place } from "../logic/levels.ts";
import { padsOf, recordsOf, rowsOf, warpWorlds, type Facts, type Pad, type Progress } from "../logic/save.ts";
import { missing, seconds } from "../logic/time.ts";
import { Fact } from "../parts/facts.tsx";
import { PadButton } from "../parts/pad.tsx";

interface Props {
  chapter: number;
  world: number;
  /** The pad picked in the game. */
  here: Place | undefined;
  progress: Progress;
  facts: Facts | undefined;
  hints: boolean;
  onWorld: (world: number) => void;
}

/** The levels of a chapter as slabs, and beside them the one picked: in the game, or by a tap here. */
export function LevelsScreen({ chapter, world, here, progress, facts, hints, onWorld }: Props) {
  const records = recordsOf(progress);
  const warps = warpWorlds(chapter, records, facts, here);
  const pads = padsOf(chapter, world, records, facts, hints);
  const [tapped, tap] = useState<Place>();
  // a new pick in the game takes the panel back to it
  const [last, setLast] = useState(here);
  if (here !== last && !samePlace(here, last)) {
    setLast(here);
    tap(undefined);
  }
  const picked = pads.find((p) => samePlace(p, tapped)) ?? pads.find((p) => samePlace(p, here));
  const worlds: [number, string][] = [[LIGHT, "Light"], [DARK, "Dark"], ...(warps.length ? ([[warps[0]!, "Warp"]] as [number, string][]) : [])];
  const few = pads.length < 10;
  return (
    <>
      <header className="flex shrink-0 items-center justify-between gap-2 pl-3 pr-2">
        <h1 className="min-w-0 truncate text-[26px]">{chapterOf(chapter)?.name}</h1>
        <div className="flex shrink-0">
          {worlds.map(([key, word]) => {
            const on = key === world || (key >= 2 && world >= 2);
            return (
              <button key={word} type="button" aria-pressed={on} onClick={() => onWorld(key)} className={`tab !flex-none px-3 ${on ? "tab-on" : ""}`}>
                {word}
              </button>
            );
          })}
        </div>
      </header>
      <div className="flex min-h-0 flex-1 gap-2 px-2 portrait:flex-col">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
          {world >= 2 && warps.length > 1 && (
            <div className="flex shrink-0">
              {warps.map((w) => (
                <button key={w} type="button" aria-pressed={w === world} onClick={() => onWorld(w)} className={`tab ${w === world ? "tab-on" : ""}`}>
                  Zone {w - 1}
                </button>
              ))}
            </div>
          )}
          <div
            className={`grid min-h-0 flex-1 gap-1 ${few ? `grid-cols-3 ${pads.length > 3 ? "max-h-[210px]" : "max-h-[104px]"}` : "grid-cols-5 grid-rows-4"}`}
          >
            {pads.map((pad) => (
              <PadButton key={pad.level} pad={pad} here={samePlace(pad, here)} shown={pad === picked} onPick={() => tap(pad)} />
            ))}
          </div>
        </div>
        {!picked && here?.level === BOSS && here.chapter === chapter && here.world === world ? (
          <Boss chapter={chapter} world={world} progress={progress} />
        ) : (
          <Side pad={picked} pads={pads} />
        )}
      </div>
    </>
  );
}

const shell = "shade flex w-[176px] shrink-0 flex-col justify-center px-3 portrait:min-h-[150px] portrait:py-2 portrait:w-full";

/** The boss is picked in the game: it has no time, only a door. */
function Boss({ chapter, world, progress }: { chapter: number; world: number; progress: Progress }) {
  const row = rowsOf(progress, undefined)[chapter - 1];
  const beaten = world === DARK ? row?.darkBoss : row?.boss === "beaten";
  const left = (chapterOf(chapter)?.bossNeeds ?? 0) - (row?.light ?? 0);
  return (
    <aside className={shell}>
      <p className="text-[30px] leading-none">{numberOf({ chapter, world: LIGHT, level: BOSS })}</p>
      <p className="mt-2 text-[21px] leading-tight text-muted">
        {beaten ? "Beaten" : world === DARK ? "Not beaten yet" : left > 0 ? `Opens after ${left} more ${left === 1 ? "level" : "levels"}` : "Open"}
      </p>
    </aside>
  );
}

function Side({ pad, pads }: { pad: Pad | undefined; pads: Pad[] }) {
  if (!pad) {
    const beaten = pads.filter((p) => p.beaten).length;
    return (
      <aside className={shell}>
        <p className="text-[40px] leading-none">
          {beaten}
          <span className="text-[24px] text-muted"> of {pads.length}</span>
        </p>
        <p className="mt-1 text-[19px] leading-tight text-muted">levels beaten. Tap one to see its times.</p>
      </aside>
    );
  }
  const lacks = pad.best !== undefined && pad.par !== undefined ? missing(pad.best, pad.par) : undefined;
  return (
    <aside className={shell}>
      <p className="text-[30px] leading-none">{numberOf(pad)}</p>
      {pad.name && <p className="mt-1 line-clamp-2 text-[19px] leading-tight text-muted">{pad.name}</p>}
      <dl className="mt-2 grid gap-1 portrait:grid-cols-3">
        <Fact word="Your best">{pad.best === undefined ? <span className="text-muted">none yet</span> : seconds(pad.best)}</Fact>
        {pad.par !== undefined && (
          <Fact word="A+ is under" tone="text-gold">
            {seconds(pad.par)}
          </Fact>
        )}
        {lacks !== undefined && <Fact word="Still to gain">{seconds(lacks)}</Fact>}
      </dl>
      {pad.open === false && <p className="mt-2 text-[18px] leading-tight">Opens with an A+ on {numberOf({ ...pad, world: LIGHT })}</p>}
    </aside>
  );
}
