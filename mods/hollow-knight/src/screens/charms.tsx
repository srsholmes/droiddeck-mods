import { useState } from "react";
import { Pic } from "../art/pictures.tsx";
import { wearing } from "../logic/advice.ts";
import { Diamond, Fleur, Notch } from "../parts/ornaments.tsx";
import type { Charms } from "../protocol.ts";
import { useSettings } from "../settings.ts";

type Charm = Charms["owned"][number];
const none: ReadonlySet<string> = new Set();

/** @param first Chosen when the screen opens. */
export function CharmsScreen({ charms, first, fresh = none }: { charms: Charms; first?: number; fresh?: ReadonlySet<string> }) {
  const worn = charms.equipped.flatMap((id) => charms.owned.find((c) => c.id === id) ?? []);
  const { hints } = useSettings();
  const [chosen, choose] = useState(first);
  const shown = charms.owned.find((c) => c.id === chosen) ?? worn[0] ?? charms.owned[0];
  if (!shown)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <h1 className="font-display text-3xl">No charms yet</h1>
        <Fleur className="w-40" />
        <p className="text-xl text-muted">
          You have {charms.slots} {charms.slots === 1 ? "notch" : "notches"} to wear them in.
        </p>
      </div>
    );
  const pick = (c: Charm) => () => choose(c.id);
  return (
    <div className="flex h-full landscape:flex-row portrait:flex-col">
      <div className="flex min-h-0 min-w-0 flex-[1.55] flex-col">
        <div className="flex min-h-[58px] flex-wrap items-center justify-center gap-0.5 px-2 pt-2">
          {worn.length ? (
            worn.map((c) => <CharmButton key={c.id} charm={c} size={worn.length > 6 ? 40 : 50} on={c.id === shown.id} onClick={pick(c)} />)
          ) : (
            <p className="text-lg text-muted">You wear none</p>
          )}
        </div>
        <div className="flex flex-col items-center gap-1 pb-1">
          <Fleur className="w-56" />
          <p className="flex flex-wrap items-center justify-center gap-1.5 px-2" aria-label={`${charms.used} of ${charms.slots} notches used`}>
            {Array.from({ length: Math.max(charms.slots, charms.used) }, (_, i) => (
              <Notch key={i} full={i < charms.used} over={i >= charms.slots} />
            ))}
          </p>
          {charms.over && <p className="text-lg font-bold text-[rgb(255_150_165)]">Overcharmed: you take double damage</p>}
        </div>
        <div className="fade-list min-h-0 flex-1 overflow-y-auto px-2 py-2">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(54px,1fr))] justify-items-center gap-y-1.5">
            {charms.owned.map((c) => (
              <CharmButton
                key={c.id}
                charm={c}
                size={50}
                on={c.id === shown.id}
                dim={charms.equipped.includes(c.id)}
                fresh={fresh.has(String(c.id))}
                onClick={pick(c)}
              />
            ))}
          </div>
        </div>
      </div>
      <aside className="flex min-h-0 flex-1 flex-col items-center gap-1.5 px-3 pt-2 text-center portrait:flex-[0.8]">
        <div className="shrink-0 rounded-full bg-[radial-gradient(closest-side,rgb(var(--glow)/.65),transparent)] portrait:hidden">
          <CharmPicture charm={shown} size={104} />
        </div>
        <h2 className="font-display text-[22px] font-semibold leading-tight">{shown.name}</h2>
        <p className="flex shrink-0 gap-1.5" aria-label={`Costs ${shown.cost}`}>
          {shown.cost ? Array.from({ length: shown.cost }, (_, i) => <Notch key={i} full />) : <span className="text-muted">Costs nothing</span>}
        </p>
        <p className="shrink-0 text-lg font-bold text-accent">{wearing(charms, shown.id, hints)}</p>
        <p className="fade-list min-h-0 flex-1 overflow-y-auto pb-4 pt-1.5 text-[17px] leading-snug">{shown.text}</p>
      </aside>
    </div>
  );
}

function CharmButton({
  charm,
  size,
  on,
  dim = false,
  fresh = false,
  onClick,
}: {
  charm: Charm;
  size: number;
  on: boolean;
  dim?: boolean;
  fresh?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={charm.name}
      aria-pressed={on}
      onClick={onClick}
      className={`relative grid min-h-touch min-w-touch place-items-center rounded-full ${on ? "bg-[radial-gradient(closest-side,rgb(206_222_255/.6),transparent)]" : ""} ${dim ? "opacity-40" : ""}`}
    >
      <CharmPicture charm={charm} size={size} />
      {fresh && <Diamond className="absolute right-0.5 top-0.5" />}
    </button>
  );
}

/** Without the game's picture: a stone with the charm's first letter. */
function CharmPicture({ charm, size }: { charm: Charm; size: number }) {
  return (
    <Pic name={charm.pic} size={size} className={charm.broken ? "opacity-50 grayscale" : ""}>
      <span
        className="grid place-items-center rounded-full border border-accent/50 bg-[radial-gradient(circle_at_35%_30%,rgb(96_118_172),rgb(20_28_52))] font-display"
        style={{ width: size * 0.84, height: size * 0.84, fontSize: size * 0.4 }}
      >
        {charm.name[0]}
      </span>
    </Pic>
  );
}
