import { useCallback, useRef, useState } from "react";
import { calledOf, isTold, type City, type Spot } from "../logic/quiz.ts";
import { SortIcon } from "../parts/sort-icon.tsx";
import { Feats } from "../parts/feats.tsx";
import { TellingSwitch } from "../parts/telling.tsx";
import type { Telling } from "../settings.ts";

interface Props {
  /** This city first, when it has any. */
  cities: readonly City[];
  here: string | undefined;
  nameOf: (level: string) => string;
  telling: Telling;
  revealed: ReadonlySet<string>;
  onReveal: (key: string) => void;
  onShow: (spot: Spot) => void;
}

/** The quiz: which spots there are, and how many of their tricks are done. */
export function SpotsScreen({ cities, here, nameOf, telling, revealed, onReveal, onShow }: Props) {
  const [level, setLevel] = useState<string>();
  const [key, setKey] = useState<string>();
  /** Where the list was before a spot was opened. */
  const scrolled = useRef(0);
  const back = useCallback((list: HTMLElement | null) => void (list && (list.scrollTop = scrolled.current)), []);
  const city = cities.find((c) => c.level === level) ?? cities[0]!;
  const spot = telling === "hidden" ? undefined : city.spots.find((s) => s.key === key);
  const others = cities.filter((c) => c !== city);
  const spots = city.spots.map((s) => ({ ...s, ...calledOf(s, isTold(s, telling, revealed)) }));

  if (spot)
    return (
      <main className="flex h-full flex-col px-4 pb-3 pt-3">
        <div className="label flex min-h-0 flex-col">
          <header className="label-head flex shrink-0 items-center gap-1 pr-2">
            <button type="button" aria-label="Back" onClick={() => setKey(undefined)} className="grid h-[52px] w-[56px] shrink-0 place-items-center">
              <svg viewBox="0 0 24 24" width={28} height={28} aria-hidden>
                <path d="M15 3L6 12L15 21" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <h1 className="min-w-0 flex-1 truncate text-[28px] font-bold leading-9">{calledOf(spot, isTold(spot, telling, revealed)).name}</h1>
            {spot.at && city.level === here && (
              <button type="button" onClick={() => onShow(spot)} className="chip min-h-[46px] shrink-0 px-3 text-[20px] font-bold leading-6">
                On the map
              </button>
            )}
          </header>
          <Feats spot={spot} revealed={telling === "reveal" || revealed.has(spot.key)} onReveal={() => onReveal(spot.key)} />
        </div>
      </main>
    );
  return (
    <main className="flex h-full flex-col px-4 pt-3">
      <div className="label shrink-0">
        <header className="label-head flex items-center justify-between gap-3 px-4 py-1">
          <h1 className="min-w-0 truncate text-[28px] font-bold leading-9">{nameOf(city.level)}</h1>
          <p className="shrink-0 font-marker text-[25px] leading-9">
            {city.done} of {city.tricks} done
          </p>
        </header>
        <div className="px-3 py-2.5">
          <TellingSwitch />
        </div>
      </div>
      <div
        key={city.level}
        ref={back}
        onScroll={(e) => void (scrolled.current = e.currentTarget.scrollTop)}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-4"
      >
        {here !== undefined && !cities.some((c) => c.level === here) && (
          <p className="paint px-1 pt-3 text-[21px] font-bold leading-7">{nameOf(here)} has no tricks of this kind. These places have.</p>
        )}
        {telling === "hidden" ? (
          <div className="px-1 pb-2 pt-4">
            <p className="sprayed text-[46px] font-bold leading-[1]">
              {city.spots.length} {city.spots.length === 1 ? "spot" : "spots"}, {city.tricks} {city.tricks === 1 ? "trick" : "tricks"}
            </p>
            <p className="paint mt-2 text-[22px] font-bold leading-7">
              Somebody did each of them here for real, and the game counts when you do it too. Do you know where, and which?
            </p>
          </div>
        ) : (
          <ol className="label mt-3">
            {spots.map((s) => (
              <li key={s.key} className="label-row">
                <button
                  type="button"
                  aria-label={`${s.name}, ${s.done} of ${s.feats.length}`}
                  onClick={() => setKey(s.key)}
                  className="flex min-h-[50px] w-full items-center gap-3 px-4 text-left"
                >
                  <SortIcon sort={s.sort} size={28} />
                  <span className="min-w-0 flex-1 break-words text-[23px] font-bold leading-7">{s.name}</span>
                  <span
                    className={`shrink-0 rounded-md px-2 font-marker text-[22px] leading-8 ${s.done === s.feats.length ? "bg-[#bedc32]" : s.done ? "trophy" : ""}`}
                  >
                    {s.done} of {s.feats.length}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {others.length > 0 && (
          <>
            <h2 className="paint px-1 pb-1.5 pt-4 font-marker text-[24px] leading-8">Elsewhere</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {others.map((c) => (
                <button
                  key={c.level}
                  type="button"
                  aria-label={`${nameOf(c.level)}, ${c.done} of ${c.tricks}`}
                  onClick={() => ((scrolled.current = 0), setLevel(c.level))}
                  className="label min-h-[58px] px-3 py-1.5 text-left"
                >
                  <span className="block truncate text-[22px] font-bold leading-6">{nameOf(c.level)}</span>
                  <span className="block text-[19px] leading-6">
                    {c.done} of {c.tricks} done
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
