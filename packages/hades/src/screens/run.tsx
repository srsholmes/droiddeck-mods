import { reason } from "../logic/combos.ts";
import { slotName } from "../logic/offer.ts";
import { words } from "../logic/words.ts";
import { Backdrop, Figure } from "../parts/pictures.tsx";
import { Vitals } from "../parts/vitals.tsx";
import { useArt } from "../art/react.ts";
import { useDisplay } from "../display.ts";
import { Boon } from "./boon.tsx";
import { useRunView } from "./context.ts";

/** Between fights and doors: what to look for, what fills each slot, and how you are doing. Without hints the weapon stands where the goal would. */
export function RunScreen() {
  const { game, build, goal, hints } = useRunView();
  const run = build.run;
  const { shows } = useDisplay();
  // What stands only on the game's screen leaves its place to the goal.
  const size = 140 + (shows.boons ? 0 : 60) + (shows.health ? 0 : 30);
  const more = size > 140;
  const last = run.traits.at(-1);
  const gods = goal ? goal.gods.map((g) => build.godName(g)) : [];
  const slots = goal && !goal.met ? goal.slots.map((s) => slotName(game, s)).filter((s): s is string => s !== undefined) : [];
  // What the run is built on comes before the combo, as at the doors.
  const first = goal?.first === undefined ? undefined : { gods: build.godsOf(goal.first), slot: slotName(game, build.rules.traits[goal.first]?.slot) };
  const after = goal && first ? goal.gods.filter((g) => !first.gods.includes(g)).map((g) => build.godName(g)) : [];
  return (
    <>
      <Backdrop view="run" biome={run.biome} />
      <Figure
        who={hints ? (first?.gods[0] ?? goal?.gods.find((g) => run.gods.includes(g)) ?? goal?.gods[0]) : run.gods.at(-1)}
        x={80}
        y={24}
        height={104}
        className="fade-corner portrait:opacity-50"
      />
      <main className="absolute inset-y-0 left-0 right-16 flex flex-col justify-between px-3 pb-3 pt-2">
        {goal ? (
          <section className={`flex items-center gap-3 ${shows.boons ? "" : "flex-1"}`}>
            <Boon id={goal.id} size={size} className={more ? "portrait:!h-36 portrait:!w-36" : "portrait:!h-24 portrait:!w-24"} />
            <div className="min-w-0">
              <h4>{reason(build, goal).title}</h4>
              <h2 className="!text-[30px] !leading-9">{build.name(goal.id)}</h2>
              <p className="text-[24px] font-extrabold leading-7 text-good">Look for {words(first ? first.gods.map((g) => build.godName(g)) : gods, "or")}</p>
              <p className="text-xl font-bold leading-6">
                {first ? `${first.slot} first${after.length ? `, then ${words(after, "or")}` : ""}` : goal.met ? "It can now be offered" : words(slots, "or")}
              </p>
            </div>
          </section>
        ) : (
          <section className="py-4">
            <h2>{run.weaponName ?? "A new run"}</h2>
            <p className="text-[22px] font-extrabold leading-7">{hints ? "Take a boon to see what it opens" : run.aspectName}</p>
            {!shows.boons && !hints && last && (
              <div className="flex items-center gap-3 pt-5">
                <Boon id={last.id} size={size - 40} />
                <p className="min-w-0 text-[26px] font-extrabold leading-8">
                  <span className="block text-lg font-bold leading-6 text-muted">Your last boon</span>
                  {build.name(last.id)}
                </p>
              </div>
            )}
          </section>
        )}
        {shows.boons && <Slots />}
        <Vitals run={run} />
      </main>
    </>
  );
}

export function Slots() {
  const { game, build } = useRunView();
  const art = useArt();
  return (
    <ul className={`-mx-1 grid gap-y-1 portrait:grid-cols-3 ${Object.keys(game.slots).length > 5 ? "grid-cols-6" : "grid-cols-5"}`}>
      {Object.entries(game.slots).map(([slot, label]) => {
        const id = build.slots[slot];
        const empty = art.sprite(art.plan.slot[slot]);
        return (
          <li key={slot} className="flex flex-col items-center text-center">
            {id ? (
              <Boon id={id} size={76} />
            ) : (
              <span data-icon className="flex h-[76px] w-[76px] items-center justify-center">
                {empty ? (
                  <img alt="" src={empty} className="h-16 w-16 brightness-[1.8]" />
                ) : (
                  <span className="h-14 w-14 rounded-xl border-2 border-dashed border-muted/60" />
                )}
              </span>
            )}
            <b className={`text-[17px] leading-[17px] ${id ? "" : "text-muted"}`}>{id ? build.name(id) : label}</b>
          </li>
        );
      })}
    </ul>
  );
}
