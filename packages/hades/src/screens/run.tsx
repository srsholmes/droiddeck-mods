import { reason } from "../logic/combos.ts";
import { slotName } from "../logic/offer.ts";
import { words } from "../logic/words.ts";
import { Backdrop, Figure, Sprite } from "../parts/pictures.tsx";
import type { Run } from "../protocol.ts";
import { useArt } from "../art/react.ts";
import { Boon } from "./boon.tsx";
import { useRunView } from "./context.ts";

/** Between fights and doors: what to look for, what fills each slot, and how you are doing. Without hints the weapon stands where the goal would. */
export function RunScreen() {
  const { game, build, goal, hints } = useRunView();
  const run = build.run;
  const gods = goal ? goal.gods.map((g) => build.godName(g)) : [];
  const slots = goal && !goal.met ? goal.slots.map((s) => slotName(game, s)).filter((s): s is string => s !== undefined) : [];
  return (
    <>
      <Backdrop view="run" biome={run.biome} />
      <Figure
        who={hints ? (goal?.gods.find((g) => run.gods.includes(g)) ?? goal?.gods[0]) : run.gods.at(-1)}
        x={80}
        y={24}
        height={104}
        className="fade-corner portrait:opacity-50"
      />
      <main className="absolute inset-y-0 left-0 right-16 flex flex-col justify-between px-3 pb-3 pt-2">
        {goal ? (
          <section className="flex items-center gap-3">
            <Boon id={goal.id} size={140} className="portrait:!h-24 portrait:!w-24" />
            <div className="min-w-0">
              <h4>{reason(build, goal).title}</h4>
              <h2 className="!text-[30px] !leading-9">{build.name(goal.id)}</h2>
              <p className="text-[24px] font-extrabold leading-7 text-good">Look for {words(gods, "or")}</p>
              <p className="text-xl font-bold leading-6">{goal.met ? "It can now be offered" : words(slots, "or")}</p>
            </div>
          </section>
        ) : (
          <section className="py-4">
            <h2>{run.weaponName ?? "A new run"}</h2>
            <p className="text-[22px] font-extrabold leading-7">{hints ? "Take a boon to see what it opens" : run.aspectName}</p>
          </section>
        )}
        <Slots />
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

/** What stands beside the Death Defiance icon: "x3", nothing for the last one, and undefined, so no icon either, when none is left. */
export const besideLife = (lives: number | undefined): string | undefined => (lives ? (lives > 1 ? `x${lives}` : "") : undefined);

export function Vitals({ run }: { run: Run }) {
  const art = useArt();
  const lives = besideLife(run.lives);
  return (
    <section className="flex items-center gap-2">
      {run.hex !== undefined && (
        <div data-clip className="moon relative h-14 w-14 shrink-0 overflow-hidden" role="meter" aria-label="Hex" aria-valuenow={Math.round(run.hex * 100)}>
          <div className="absolute inset-0 rounded-full" style={{ background: "#0b1626f0", transform: `translateX(${-run.hex * 104}%)` }} />
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        {run.hp !== undefined && run.maxHp !== undefined && <Vital label="Health" kind="bar-health" value={run.hp} max={run.maxHp} extra={run.armor} />}
        {run.mana !== undefined && run.maxMana !== undefined && <Vital label="Magick" kind="bar-magick" value={run.mana} max={run.maxMana} />}
        {run.call !== undefined && (
          <div role="meter" aria-label="Call" aria-valuenow={Math.round(run.call * 100)} className="bar h-3 !border">
            <div className="bar-call h-full" style={{ width: `${run.call * 100}%` }} />
          </div>
        )}
      </div>
      {lives !== undefined && (
        <span className="flex items-center text-xl font-extrabold">
          <Sprite name={art.plan.life} size={40} instead={<span className="mr-1 text-bad">♥</span>} />
          {lives}
        </span>
      )}
      <div className="text-[19px] font-bold leading-[23px]">
        <p>{run.biomeName ?? (run.depth !== undefined ? `Chamber ${run.depth}` : "")}</p>
        {run.gold !== undefined && (
          <p className="flex items-center gap-1">
            <Sprite name={art.plan.coin} size={22} instead={<span className="h-4 w-4 rounded-full bg-[#e3b34a]" />} />
            {run.gold}
          </p>
        )}
      </div>
    </section>
  );
}

function Vital({ label, kind, value, max, extra }: { label: string; kind: string; value: number; max: number; extra?: number }) {
  const low = label === "Health" && max > 0 && value / max < 0.3;
  return (
    <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="bar h-[30px]">
      <div className={`absolute inset-y-0 left-0 ${kind}`} style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` }} />
      <b className="absolute inset-y-0 left-2.5 flex items-center whitespace-nowrap text-[22px] font-extrabold leading-none">
        {value}
        <small className="ml-1 text-[17px]">/ {max}</small>
        {extra !== undefined && <small className="ml-1 text-[17px]">+{extra}</small>}
        {low && <small className="ml-2 bg-white px-1 text-[17px] text-black [text-shadow:none]">Low</small>}
      </b>
    </div>
  );
}
