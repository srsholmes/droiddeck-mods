import type { TopicData } from "@mods/kit";
import { isLow, share } from "../logic/vitals.ts";
import type { protocol } from "../protocol.ts";
import { Icon } from "./art.tsx";

/** What is worth a glance on every screen: health, EVE, what refills them, dollars and ADAM. */
export function Belt({ vitals }: { vitals: TopicData<typeof protocol, "vitals"> | undefined }) {
  const { health, maxHealth, eve, maxEve, kits, hypos, dollars, adam } = vitals ?? {};
  return (
    <footer className="belt flex h-[58px] shrink-0 items-center justify-between gap-1 px-[16px] portrait:gap-0.5 portrait:px-[10px]">
      <Tube name="Health" value={health} most={maxHealth} look="tube-health" />
      <Count icon="MedHypo" label="First aid kits" n={kits} />
      <Tube name="EVE" value={eve} most={maxEve} look="tube-eve" />
      <Count icon="BioAmmoHypo" label="EVE hypos" n={hypos} />
      <Count icon="Credits" label="$ Dollars" n={dollars} />
      <Count icon="Adam" label="ADAM" n={adam} />
    </footer>
  );
}

function Tube({ name, value, most, look }: { name: string; value: number | undefined; most: number | undefined; look: string }) {
  const low = isLow(value, most);
  return (
    <span aria-label={name} className="relative block h-[30px] min-w-[66px] portrait:min-w-[52px] max-w-[126px] flex-1">
      <span className="absolute inset-x-[5px] inset-y-[5px] overflow-hidden bg-[#0b1013]">
        <span className={`block h-full ${look} ${low ? "tube-low" : ""}`} style={{ width: `${share(value, most) * 100}%` }} />
      </span>
      <span className="tube absolute inset-0" />
      <b className="tube-text absolute inset-0 flex items-center justify-center text-[18px] leading-none">
        {value === undefined ? "–" : low ? `Low ${value}` : value}
      </b>
    </span>
  );
}

function Count({ icon, label, n }: { icon: string; label: string; n: number | undefined }) {
  return (
    <span aria-label={label} className="flex shrink-0 items-center gap-1 portrait:gap-0.5">
      <Icon name={icon} label={label} size={30} className="portrait:!h-[22px] portrait:!w-[22px]" />
      <b className={`text-[20px] tabular-nums leading-none portrait:text-[16px] ${n === 0 ? "text-muted" : ""}`}>{n ?? "–"}</b>
    </span>
  );
}
