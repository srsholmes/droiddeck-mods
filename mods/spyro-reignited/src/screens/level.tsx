import { LEVELS } from "../data/levels.ts";
import { countsOf, type Count, type Data, type Found, isDone } from "../logic/found.ts";
import { number, time } from "../logic/view.ts";
import { Art } from "../parts/art.tsx";
import { Plank } from "../parts/frame.tsx";
import { Niches } from "../parts/niches.tsx";

interface Props {
  id: number;
  found: Found | undefined;
  here: Data<"here"> | undefined;
  lives: number | undefined;
  loading: boolean;
}

/** The level that is played: what is left in it, large, and a niche for every dragon, egg, orb and talisman. */
export function LevelScreen({ id, found, here, lives, loading }: Props) {
  const level = LEVELS[id];
  const counts = level ? countsOf(level, found) : [];
  const first = counts.find((c) => c.what === "gems" || c.what === "prizes");
  const niches = counts.filter((c) => c.what !== "gems");
  // the dragons, or in game 3 who came out of the eggs; an egg of game 1 has no name in the save
  const named = id >= 300 ? "eggs" : "dragons";
  const long = (level?.name.length ?? 0) > 14;
  const done = counts.length > 0 && isDone(counts);
  return (
    <main className="flex h-full flex-col px-2.5 pt-2">
      <header className="flex shrink-0 gap-2">
        <Plank className="min-w-0 flex-1 justify-between gap-3 px-4">
          <h1 className={`min-w-0 font-display leading-6 text-cream portrait:text-[20px] portrait:leading-5 ${long ? "text-[24px]" : "text-[28px]"}`}>
            {level?.name ?? "A new place"}
          </h1>
          <p className="shrink-0 text-right text-[17px] leading-5 text-soft">
            {loading ? "On the way..." : level && (level.world !== id ? LEVELS[level.world]!.name : "Home world")}
          </p>
        </Plank>
        {lives !== undefined && (
          <Plank className="shrink-0 gap-2 px-4">
            <span className="text-[17px] text-soft">Lives</span>
            <b className="text-[25px] text-cream">{lives}</b>
          </Plank>
        )}
      </header>
      {!level ? (
        <Nothing text="This place is not in the guidebook." />
      ) : counts.length === 0 ? (
        <Nothing text="Nothing to collect here." />
      ) : (
        <div className="flex min-h-0 flex-1 justify-center gap-2.5 pb-1 pt-2 portrait:flex-col portrait:items-center">
          {first && <Arch count={first} done={done} best={here?.best} />}
          {niches.length > 0 && (
            <div className="frame flex min-h-0 min-w-0 max-w-[330px] flex-1 flex-col gap-2 p-1.5 portrait:w-full portrait:max-w-none">
              {niches.map((c) => (
                <Niches key={c.what} row={niches.length > 1} level={id} count={c} names={c.what === named ? here?.names : undefined} />
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

function Nothing({ text }: { text: string }) {
  return (
    <div className="grid min-h-0 flex-1 place-items-center">
      <p className="frame px-8 py-6 text-center font-display text-[31px] text-cream">{text}</p>
    </div>
  );
}

/** The gate with the number: what is left of the gems, or how many prizes of a flight. */
function Arch({ count: { what, found, of, left }, done, best }: { count: Count; done: boolean; best: number | undefined }) {
  const flight = what === "prizes";
  return (
    <section className={`${done ? "arch arch-blaze" : "arch"} relative h-full w-[236px] shrink-0 portrait:h-[46%] portrait:w-[300px]`}>
      <div className="arch-night absolute" />
      <div className="absolute inset-x-[11%] bottom-0 top-[9%] flex flex-col items-center">
        {left === 0 ? (
          <p className="big mt-4 text-center text-[42px] leading-[42px] portrait:mt-3 portrait:text-[32px] portrait:leading-[32px]">
            All
            <br />
            found
          </p>
        ) : (
          <>
            <p
              className={`big mt-1 ${number(left).length > 3 ? "text-[62px]" : "text-[84px]"} h-[84px] leading-[88px] portrait:h-[62px] portrait:text-[58px] portrait:leading-[64px]`}
            >
              {number(left)}
            </p>
            <p className="text-[22px] uppercase leading-6 tracking-wider text-gold">{flight ? "prizes left" : "left"}</p>
          </>
        )}
        <p className="mt-1 text-[18px] leading-6 text-cream">
          {number(found)} of {number(of)} {flight ? "won" : "gems"}
        </p>
        {flight && best !== undefined && (
          <p className="text-[18px] leading-6 text-cream">
            <span className="text-soft">Best time</span> {time(best)}
          </p>
        )}
        <Art name={flight ? "prizes" : "heap"} className="mt-auto max-h-[78px] min-h-0 w-full flex-1" />
      </div>
    </section>
  );
}
