import type { ReactNode } from "react";
import { clock } from "../logic/chests.ts";
import type { Build, Item, Run } from "../logic/gear.ts";
import { Icon } from "../parts/icon.tsx";
import { Strip } from "../parts/strip.tsx";

/** What is held and at which level, as the game's own pause menu has it. Nothing about what it could become. */
export function HeldScreen({ run, build, items, note }: { run: Run; build: Build; items: Map<number, Item>; note?: ReactNode }) {
  const last = !run.on && ["Last run", run.name, run.time !== undefined && clock(run.time)].filter(Boolean).join(", ");
  return (
    <>
      {last ? <p className="shade shrink-0 px-1 text-[20px] leading-tight">{last}</p> : <Strip run={run} />}
      {note}
      <div className="flex min-h-0 flex-1 gap-1.5">
        <Held title="Weapons" one="Weapon" held={build.weapons} slots={build.weaponSlots} items={items} />
        <Held title="Passives" one="Passive" held={build.passives} slots={build.passiveSlots} items={items} />
      </div>
    </>
  );
}

function Held({ title, one, held, slots, items }: { title: string; one: string; held: Build["weapons"]; slots?: number; items: Map<number, Item> }) {
  return (
    <section className="window scroll min-w-0 flex-1 overflow-y-auto px-2 pb-1">
      <h2 className="flex items-baseline justify-between py-1 text-[17px] text-muted">
        {title}
        <span>{slots === undefined ? held.length : `${held.length} of ${slots}`}</span>
      </h2>
      <ul>
        {held.map(([id, level]) => {
          const item = items.get(id);
          return (
            <li key={id} className="flex min-h-[40px] items-center gap-2 border-t border-white/10">
              <Icon item={item} box={34} />
              <span className="min-w-0 flex-1 break-words text-[16px] leading-tight portrait:text-[14px]">{item?.name ?? one}</span>
              <b className={`shrink-0 text-[17px] ${level >= (item?.levels ?? Infinity) ? "text-accent" : ""}`}>{level}</b>
            </li>
          );
        })}
        {!held.length && <li className="border-t border-white/10 py-2 text-[16px] text-muted">None yet</li>}
      </ul>
    </section>
  );
}
