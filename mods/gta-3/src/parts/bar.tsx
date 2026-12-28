import { Picture } from "@mods/gta-de/react";
import { dollars, type Player, type Status, time } from "@mods/gta-de";
import type { ReactNode } from "react";
import { carPercent, held } from "../logic/status.ts";

export type Tab = "map" | "left" | "setup";
const TABS: { key: Tab; label: string }[] = [
  { key: "map", label: "Map" },
  { key: "left", label: "Left to find" },
  { key: "setup", label: "Setup" },
];

function Meter({ label, value, percent, colour }: { label: string; value: string; percent: number; colour: string }) {
  return (
    <div role="meter" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="flex items-end gap-1.5">
      <span className="text-[26px] leading-7 tabular-nums">{value}</span>
      <span className="block">
        <span className="block text-sm leading-4 text-muted">{label}</span>
        <span className="mt-0.5 block h-2.5 -skew-x-12 bg-panel">
          <span className="block h-full" style={{ width: `${Math.min(100, percent)}%`, background: colour }} />
        </span>
      </span>
    </div>
  );
}

/** Health, car, weapon. A value the game does not give closes its gap. */
function Vitals({ status, player }: { status: Status; player: Player | undefined }) {
  const gun = held(status);
  const car = player?.vehicle?.health;
  const parts: ReactNode[] = [];
  if (status.health !== undefined)
    parts.push(<Meter key="h" label="Health" value={`${status.health}`} percent={(100 * status.health) / (status.maxHealth || 100)} colour="#d8452f" />);
  if (status.armour)
    parts.push(<Meter key="a" label="Armour" value={`${status.armour}`} percent={(100 * status.armour) / (status.maxArmour || 100)} colour="#c9d6de" />);
  if (car !== undefined)
    parts.push(<Meter key="c" label={car < 250 ? "On fire" : "Car"} value={`${carPercent(car)}%`} percent={carPercent(car)} colour="#f2a81d" />);
  if (gun)
    parts.push(
      <div key="g" className="flex items-center gap-1.5">
        <Picture name={`T_${gun.file}_BC`} className="-my-2 h-12 w-12" instead={<span className="text-base text-muted">{gun.name}</span>} />
        {gun.ammo && <span className="whitespace-nowrap text-xl tabular-nums">{gun.ammo}</span>}
      </div>,
    );
  return (
    <div className="flex h-11 flex-wrap portrait:h-auto portrait:gap-y-2 portrait:pb-1 items-center justify-between gap-x-3 overflow-hidden px-3" data-clip>
      {parts}
    </div>
  );
}

/** The slab of ink at the bottom of every screen. */
export function Bar({ tab, onTab, status, player, vitals }: { tab: Tab; onTab: (t: Tab) => void; status?: Status; player?: Player; vitals?: boolean }) {
  return (
    <div className="relative shrink-0 pb-1.5 pt-3">
      <svg className="absolute inset-x-0 -top-1 h-[calc(100%+4px)] w-full" viewBox="0 0 538 110" preserveAspectRatio="none" aria-hidden>
        <path d="M0 8 330 1 346-4 538 4V110H0Z" fill="#000" opacity=".5" transform="translate(0 -4)" />
        <path d="M0 10 330 4 346 0 538 7V110H0Z" fill="rgb(7 11 16)" />
        <path d="M0 10 330 4 346 0 538 7" fill="none" stroke="#f4f1e8" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative">
        {vitals && status && <Vitals status={status} player={player} />}
        <nav className="flex items-center gap-1 px-2 pt-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              aria-current={t.key === tab ? "page" : undefined}
              onClick={() => onTab(t.key)}
              className={`cut h-12 min-w-touch whitespace-nowrap px-5 text-base portrait:px-4 portrait:text-sm ${t.key === tab ? "bg-accent text-ground" : "bg-panel text-ink"}`}
            >
              {t.label}
            </button>
          ))}
          <div className="ml-auto pr-1 text-right leading-5 tabular-nums">
            {status?.money !== undefined && <p className="text-lg leading-6 text-accent">{dollars(status.money)}</p>}
            {status?.clock && <p className="text-base leading-5">{time(status.clock)}</p>}
          </div>
        </nav>
      </div>
    </div>
  );
}
