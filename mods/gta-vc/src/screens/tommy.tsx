import { bullets, dollars, time, type Status, type Weapon } from "@mods/gta-de";
import { Picture, Stars } from "@mods/gta-de/react";
import { hasBullets, weapon } from "../data/weapons.ts";
import { Backdrop, Vital } from "../parts/drawings.tsx";

/** How Tommy is doing, and every gun he carries. */
export function TommyScreen({ status }: { status: Status }) {
  const guns = (status.weapons ?? []).filter((w) => w.type > 0);
  const hand = guns.find((w) => w.slot === status.slot);
  const rest = guns.filter((w) => w !== hand);
  return (
    <main className="absolute inset-0 text-white">
      <Backdrop name="T_GTA-VICE-LOADING-1_BC" at="78% 0%" />
      <div className="absolute inset-0 flex flex-col gap-2 p-3">
        <div className="flex items-start justify-between">
          {status.money !== undefined && <p className="edged text-[40px] leading-none text-[#96f29c]">{dollars(status.money)}</p>}
          {status.clock && <p className="edged text-[28px] leading-none">{time(status.clock)}</p>}
        </div>
        <Stars lit={status.wanted ?? 0} className="h-8 gap-0.5" />
        <div className="mt-1 flex flex-col gap-2 text-[40px] leading-none">
          {status.health !== undefined && <Vital kind="health" value={status.health} low={status.health < 25} />}
          {status.armour !== undefined && <Vital kind="armour" value={status.armour} />}
        </div>
        {hand && (
          <div className="flex items-center gap-2">
            <Picture name={weapon(hand.type).picture ?? ""} className="h-[92px] w-[92px]" />
            <div>
              <p className="edged text-[21px] leading-tight">{weapon(hand.type).name}</p>
              <Bullets of={hand} />
            </div>
          </div>
        )}
        {!!rest.length && (
          <ul className="mt-auto flex gap-1 portrait:flex-wrap">
            {rest.map((w) => (
              <li
                key={w.slot}
                aria-label={weapon(w.type).name}
                className="flex min-w-0 max-w-[66px] flex-1 flex-col items-center portrait:w-[66px] portrait:flex-none rounded-lg border-[3px] border-ink bg-ground pb-0.5"
              >
                <Gun of={w} className="h-11 w-full" />
                <span className="text-[14px] font-bold leading-none text-ink portrait:text-[16px]">{ammo(w)?.total.toLocaleString("en-US") ?? "\u00a0"}</span>
              </li>
            ))}
          </ul>
        )}
        {status.weapons && !guns.length && <p className="edged mt-auto text-[24px]">Only your fists</p>}
      </div>
    </main>
  );
}

function Gun({ of, className }: { of: Weapon; className: string }) {
  const { name, picture } = weapon(of.type);
  const word = (
    <span className={`flex items-center justify-center text-center text-[11px] font-bold text-ink leading-none [overflow-wrap:anywhere] ${className}`}>
      {name}
    </span>
  );
  return picture ? <Picture name={picture} className={className} instead={word} /> : word;
}

function Bullets({ of }: { of: Weapon }) {
  const b = bullets(of);
  if (!b || !hasBullets(of.type)) return null;
  return (
    <p className="edged text-[34px] leading-none">
      {b.clip} <span className="text-[22px]">/ {b.rest}</span>
    </p>
  );
}
