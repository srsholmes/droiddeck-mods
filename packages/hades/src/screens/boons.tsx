import { slotName } from "../logic/offer.ts";
import { rarityColour } from "../parts/gods.ts";
import { Backdrop } from "../parts/pictures.tsx";
import { Boon } from "./boon.tsx";
import { useRunView } from "./context.ts";

/** Without hints in place of the Build screen: what is held, as in the game's own boon list, and nothing about what it could lead to. */
export function BoonsScreen() {
  const { game, build } = useRunView();
  const { traits, pins, biome } = build.run;
  const pinned = pins.filter((id) => !build.held.has(id) && build.isKnown(id));
  return (
    <>
      <Backdrop view="build" biome={biome} />
      <main className="scrolls absolute inset-y-0 left-0 right-16 px-3 pb-3 pt-2">
        <h2>Your boons</h2>
        {!traits.length && <p className="text-[22px] font-extrabold leading-7">None yet</p>}
        <ul className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1 portrait:grid-cols-1">
          {traits.map((t) => {
            const slot = slotName(game, t.slot ?? build.rules.traits[t.id]?.slot);
            return (
              <li key={t.id} className="flex min-h-[66px] min-w-0 items-center gap-2">
                <Boon id={t.id} size={62} />
                <div className="min-w-0">
                  <b className="block text-[20px] font-extrabold leading-[21px]">{build.name(t.id)}</b>
                  <span className="text-[17px] font-bold leading-5 text-muted">
                    {t.rarity && <span style={{ color: rarityColour(t.rarity) }}>{t.rarity} </span>}
                    {[slot, t.level !== undefined && t.level > 1 && `Level ${t.level}`].filter(Boolean).join(", ")}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        {pinned.length > 0 && <h4 className="pt-2">You pinned {pinned.map((id) => build.name(id)).join(", ")}</h4>}
      </main>
    </>
  );
}
