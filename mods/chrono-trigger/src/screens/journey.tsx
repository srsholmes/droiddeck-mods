import { useState } from "react";
import type { Tables } from "../art/tables.ts";
import { ERAS } from "../data/story.ts";
import { atPlace, closing, here, heroNames, leftBehind, next, places, sideStories } from "../logic/places.ts";
import { Window } from "../parts/art.tsx";
import { Heroes } from "../parts/heroes.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { Painting } from "../parts/painting.tsx";
import { useSettings } from "../parts/settings.ts";

const many = (n: number) => `${n} ${n === 1 ? "chest" : "chests"}`;

/** Where you are, what is still shut here, and what the story is about to take away. */
export function JourneyScreen({
  save,
  room: loaded,
  tables,
  front,
  names,
}: {
  save: { story: number; flags: string } | undefined;
  room: number | undefined;
  tables: Tables | undefined;
  front: Parameters<typeof Heroes>[0]["heroes"];
  names: ReadonlyMap<number, string>;
}) {
  const { hints, ahead } = useSettings();
  const room = atPlace(loaded);
  /* the step that was asked for: the one after it is folded again */
  const [asked, ask] = useState<number>();
  const { story = 0, flags = "" } = save ?? {};
  const now = tables && save && room !== undefined ? here(tables, room, flags) : undefined;
  const all = tables && save ? places(tables, flags) : undefined;
  const soon = hints && save && closing(all, story, now);
  const behind = hints && all ? leftBehind(all, story, now) : [];
  const sides = hints && save ? sideStories(story, flags) : [];
  const open = sides.filter((s) => !s.done);
  const to = hints && save && next(story);
  const era = now?.era ? ERAS[now.era] : undefined;
  return (
    <main className="absolute inset-0 flex flex-col overflow-hidden">
      <Painting name="night" position="12% 12%" shade="linear-gradient(90deg,#080d16c9,#080d1666 55%,#080d1600),linear-gradient(#080d1600 45%,#080d16e6 78%)" />
      {soon && (
        <p className="relative border-b-2 border-danger bg-[#0a0f16e0] px-4 py-1.5">
          <b className="text-danger">Closes soon:</b> {soon.name ?? "a place the story leads to"}
          {soon.left ? `. ${many(soon.left)} left` : ""}
        </p>
      )}
      <header className="relative min-h-0 flex-1 px-4 pt-3">
        <h1 className={`title ${era && era.length > 10 ? "text-[38px] leading-[42px]" : "text-[54px] leading-[54px]"}`}>
          {era ?? (now ? "Between the ages" : "Under way")}
        </h1>
        <i className="needle" />
        {now?.name && <h2 className="title text-[26px] leading-[29px]">{heroNames(now.name, names)}</h2>}
        {hints && now && now.chests > 0 && (
          <p className="mt-0.5">
            {now.inPlace === 0 ? (
              <>
                <b className="text-[rgb(var(--green))]">✓</b> Every chest here is open
              </>
            ) : now.inRoom ? (
              `${many(now.inRoom)} in this room${now.inPlace > now.inRoom ? `, ${now.inPlace} in the whole place` : ""}`
            ) : (
              `No chests in this room, ${now.inPlace} in the whole place`
            )}
          </p>
        )}
        {hints && now && now.chests === 0 && <p className="soft mt-0.5">No chests here</p>}
        {hints && room === undefined && <p className="soft">Walk into a place to see what is left there.</p>}
      </header>
      <div className="scroll relative flex max-h-[60%] shrink-0 flex-col gap-2 p-3 pt-1">
        {!hints && (
          <>
            <HintsOff className="-mb-2" />
            <Heroes heroes={front} names={names} />
          </>
        )}
        {behind.length > 0 && (
          <Window className="shrink-0 px-2 pb-0.5">
            <p className="soft text-[17px] leading-[20px]">Left behind</p>
            <p>
              {behind
                .slice(0, 4)
                .map((p) => `${heroNames(p.name, names)}\u00a0${p.left}`)
                .join(", ")}
              {behind.length > 4 && ` and ${behind.length - 4} more`}
            </p>
          </Window>
        )}
        {to &&
          (asked === to.from || ahead ? (
            <button type="button" onClick={() => ask(undefined)} className="window shrink-0 px-2 pb-0.5 text-left">
              <span className="soft block text-[17px] leading-[20px]">Next, {to.era}</span>
              {to.text}
            </button>
          ) : (
            <button type="button" onClick={() => ask(to.from)} className="window flex min-h-[50px] shrink-0 items-center justify-between px-2">
              <span className="text-[23px]">Where to next?</span>
              <span className="text-accent">Tap to see</span>
            </button>
          ))}
        {sides.length > 0 && (
          <Window className="shrink-0 px-2 pb-0.5">
            <p className="soft text-[17px] leading-[20px]">
              Side stories, {sides.length - open.length} of {sides.length} done
            </p>
            {open.length === 0 && <p>All done</p>}
            <ul>
              {open.map((s) => (
                <li key={s.name} className="flex justify-between gap-3">
                  <span>{s.name}</span>
                  <span className="soft whitespace-nowrap">
                    {s.where}, {s.era}
                  </span>
                </li>
              ))}
            </ul>
          </Window>
        )}
      </div>
    </main>
  );
}
