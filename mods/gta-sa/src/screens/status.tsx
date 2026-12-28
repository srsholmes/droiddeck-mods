import { bullets, day, dollars, time, type Status, type Weapon } from "@mods/gta-de";
import { Bar, Stars } from "@mods/gta-de/react";
import { hasBullets, WEAPONS } from "../data/weapons.ts";
import { Gun, Painting } from "../parts/pictures.tsx";

/** How you are doing: money, health, and every gun with its bullets. */
export function StatusScreen({ status }: { status: Status }) {
  const guns = (status.weapons ?? []).filter((w) => w.type > 0 && WEAPONS[w.type]);
  const hand = guns.find((w) => w.slot === status.slot);
  const rest = guns.filter((w) => w !== hand);
  return (
    <main className="relative h-full">
      <Painting name="T_SA-LOADING-6_BC" at="86% 50%" />
      <div className="relative flex h-full flex-col gap-2 p-2.5">
        <header>
          {status.money !== undefined && <p className="outlined font-number text-[38px] leading-none tracking-tight">{dollars(status.money)}</p>}
          {status.clock && (
            <p className="on-paper mt-2 text-xl font-bold leading-none">
              {day(status.clock)} {time(status.clock)}
            </p>
          )}
        </header>
        <div className="w-[190px] space-y-1.5">
          {status.health !== undefined && (
            <Bar label="Health" value={status.health} max={status.maxHealth ?? Math.max(100, status.health)} className="bg-danger" />
          )}
          {status.armour !== undefined && (
            <Bar label="Armour" value={status.armour} max={status.maxArmour ?? Math.max(100, status.armour)} className="bg-water" />
          )}
          <Stars lit={status.wanted ?? 0} className="h-7 gap-0.5" />
        </div>
        {hand && (
          <div className="flex items-center gap-1">
            <Gun bare {...WEAPONS[hand.type]!} className={`${rest.length > 7 ? "h-20 w-20" : "h-[104px] w-[104px]"} shrink-0`} />
            <div>
              <p className="on-paper text-xl font-bold leading-tight">{WEAPONS[hand.type]!.name}</p>
              <Bullets of={hand} big />
            </div>
          </div>
        )}
        {rest.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-y-0.5 border-[3px] border-ink bg-ground px-1 py-1">
            {rest.map((w) => (
              <li key={w.slot} aria-label={WEAPONS[w.type]!.name} className="flex w-[60px] flex-col items-center">
                <Gun {...WEAPONS[w.type]!} className="h-10 w-14" />
                <Bullets of={w} />
              </li>
            ))}
          </ul>
        )}
        {status.weapons && !guns.length && <p className="on-paper mt-auto text-lg font-bold">Only your fists.</p>}
      </div>
    </main>
  );
}

function Bullets({ of, big }: { of: Weapon; big?: boolean }) {
  const b = hasBullets(of.type) ? bullets(of) : undefined;
  if (!b) return <span className="h-4" />;
  if (!big) return <span className="font-number text-[13px] leading-4">{(b.clip + b.rest).toLocaleString("en-US")}</span>;
  return (
    <p className="outlined font-number text-[28px] leading-none">
      {b.clip} <span className="text-lg">/ {b.rest}</span>
    </p>
  );
}
