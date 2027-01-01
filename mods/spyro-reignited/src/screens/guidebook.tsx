import { useState } from "react";
import { GAMES, LEVELS } from "../data/levels.ts";
import { type Data, gameOf, type Place, totalsOf, worldsOf } from "../logic/found.ts";
import { number } from "../logic/view.ts";
import { Art } from "../parts/art.tsx";

interface Props {
  /** The level that is played. */
  here: number;
  levels: Data<"levels">;
  skillPoints: number | undefined;
  hints: boolean;
  todo: boolean;
  onTodo: (on: boolean) => void;
}
const RIBBON = ["ribbon-1", "ribbon-2", "ribbon-3", "ribbon-4", "ribbon-5", "ribbon-6"] as const;

/** The whole game as a book: a ribbon for each world, its levels on the page, all of it added up at the foot. */
export function GuidebookScreen({ here, levels, skillPoints, hints, todo, onTodo }: Props) {
  const game = gameOf(here);
  const worlds = worldsOf(game, levels.list, here);
  const current = LEVELS[here]?.world ?? worlds[0]!.id;
  // the book opens where the player is, and turns the page when they go to another world
  const [open, setOpen] = useState({ world: current, from: current });
  if (open.from !== current) setOpen({ world: current, from: current });
  const world = worlds.find((w) => w.id === open.world) ?? worlds[0]!;
  const visible = world.places.filter((p) => (p.visited || hints) && !(todo && p.done));
  const hidden = hints ? 0 : world.places.filter((p) => !p.visited).length;
  return (
    <main className="h-full p-2 pb-1">
      <div className="book flex h-full">
        <nav className="flex w-[152px] shrink-0 flex-col gap-1 py-1.5 portrait:w-[124px]">
          {worlds.map((w, i) =>
            w.visited || hints ? (
              <button
                key={w.id}
                type="button"
                aria-pressed={w === world}
                onClick={() => setOpen({ world: w.id, from: current })}
                className={`ribbon ${RIBBON[i]!} ${w === world ? "ribbon-open" : ""} flex max-h-[64px] min-h-[44px] flex-1 items-center gap-1 pl-3 pr-4 text-left font-display text-[19px] leading-[18px] portrait:text-[17px]`}
              >
                <span className="min-w-0 flex-1">{w.name}</span>
                {w.done && <Art name="seal" className="h-6 w-6 shrink-0 portrait:hidden" />}
              </button>
            ) : (
              <p key={w.id} className="ribbon ribbon-closed flex max-h-[64px] min-h-[44px] flex-1 items-center pl-3 text-[15px]">
                Not visited yet
              </p>
            ),
          )}
        </nav>
        <section className="flex min-w-0 flex-1 flex-col pb-1.5 pl-2 pr-3 pt-1.5 text-[#4a2412]">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <h1 className="font-display text-[28px] leading-6 text-[#8a1f1c]">{world.name}</h1>
            <button
              type="button"
              aria-pressed={todo}
              onClick={() => onTodo(!todo)}
              className={`${todo ? "stamp stamp-on" : "stamp"} h-[44px] shrink-0 px-3 text-[16px]`}
            >
              Still to do
            </button>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {visible.map((p) => (
              <Row key={p.id} place={p} here={p.id === here} />
            ))}
            {visible.length === 0 && hidden === 0 && <li className="py-6 text-center text-[19px]">Nothing left in this world.</li>}
            {hidden > 0 && <li className="closed mt-1 px-3 py-2 text-[16px]">{hidden === 1 ? "1 place" : `${hidden} places`} not visited yet</li>}
          </ul>
          <Totals game={game} levels={levels} skillPoints={skillPoints} />
        </section>
      </div>
    </main>
  );
}

function Row({ place: { level, counts, done, visited }, here }: { place: Place; here: boolean }) {
  return (
    <li className={`${here ? "row row-here" : "row"} flex items-center gap-2 px-1.5 py-1`}>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[20px] leading-5">{level.name}</p>
        {!visited ? (
          <p className="text-[15px] leading-5">Not visited yet</p>
        ) : counts.length === 0 ? (
          <p className="text-[15px] leading-5">Nothing to collect</p>
        ) : (
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-[16px] leading-5">
            {counts.map((c) => (
              <span key={c.what} className="flex items-center gap-1">
                <Art name={c.what} className="h-5 w-5" />
                <span className={c.left ? "" : "text-[#2f6a2c]"}>
                  {c.found}/{c.of}
                </span>
              </span>
            ))}
          </p>
        )}
      </div>
      {done && counts.length > 0 && <Art name="seal" className="h-8 w-8 shrink-0" />}
    </li>
  );
}

function Totals({ game, levels, skillPoints }: { game: 1 | 2 | 3; levels: Data<"levels">; skillPoints: number | undefined }) {
  const totals = totalsOf(game, levels.list).map((t) => ({
    ...t,
    name: t.what as string,
    art: t.what as Parameters<typeof Art>[0]["name"],
  }));
  if (skillPoints !== undefined)
    totals.push({
      what: "prizes",
      name: "skill points",
      art: "skill",
      found: skillPoints,
      of: GAMES[game].skillPoints,
    });
  return (
    <dl className="foot mt-1 flex shrink-0 justify-between gap-1 pt-1">
      {totals.map((t) => (
        <div key={t.name} className="flex flex-col items-center">
          <dd className="flex items-center gap-1 text-[18px] leading-5 text-[#8a1f1c]">
            <Art name={t.art} className="h-[18px] w-[18px]" />
            {number(t.found)}
          </dd>
          <dt className="text-center text-[14px] leading-4">
            of {number(t.of)}
            <br />
            {t.name}
          </dt>
        </div>
      ))}
    </dl>
  );
}
