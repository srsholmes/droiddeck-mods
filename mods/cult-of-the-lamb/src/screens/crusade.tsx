import { useState } from "react";
import { Pic } from "../art/pictures.tsx";
import { hearts, nearDeath } from "../logic/hearts.ts";
import { CrusadeMap } from "../parts/crusade-map.tsx";
import { CardSign, FlameSign, HeartSign, RelicSign, SwordSign } from "../parts/icons.tsx";
import { Groove, Off } from "../parts/pieces.tsx";
import type { Crusade, MapNode, Player } from "../protocol.ts";

/** While the game's own picture is not there. */
const STANDS = { weapon: SwordSign, curse: FlameSign, relic: RelicSign };
const WHO = { lamb: "Lamb", goat: "Goat" } as const;

/** What you carry and how much is left of you, beside the map of this crusade. */
export function CrusadeScreen({ crusade, map, off }: { crusade: Crusade; map: MapNode[]; off: string[] }) {
  const [who, setWho] = useState<Player["who"]>("lamb");
  const both = crusade.players.length > 1;
  const one = crusade.players.find((p) => p.who === who) ?? crusade.players[0];
  if (!one) return null;
  return (
    <div className="flex h-full gap-2 p-2 pb-1 max-[480px]:flex-col">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-1.5">
        <h1 className="shade-text truncate px-1 font-display text-[24px] leading-none">{crusade.place ?? "Crusade"}</h1>
        {both ? (
          <div className="grid gap-1">
            {crusade.players.map((p) => (
              <button
                key={p.who}
                type="button"
                aria-pressed={p === one}
                onClick={() => setWho(p.who)}
                className={`flex min-h-touch items-center gap-2 rounded-lg px-1.5 text-left ${p === one ? "bg-[rgb(255_178_92/0.18)]" : ""}`}
              >
                <span className="shade-text w-11 shrink-0 text-[18px]">{WHO[p.who]}</span>
                <Hearts of={p} size={p === one && hearts(p).length <= 10 ? 24 : 17} />
              </button>
            ))}
          </div>
        ) : (
          <Hearts of={one} size={hearts(one).length > 14 ? 24 : 32} />
        )}
        {one.fervour !== undefined && (
          <p className="shade-text flex items-center gap-2 px-1 text-[18px]">
            Fervour
            <Groove name="Fervour" value={one.fervour} color="#ff5f8a" className="flex-1" />
          </p>
        )}
        <Off parts={off} />
        <Hand key={one.who} of={one} />
      </section>
      {map.length > 0 && <CrusadeMap nodes={map} />}
    </div>
  );
}

const Hearts = ({ of, size }: { of: Player; size: number }) => (
  <span
    role="img"
    aria-label={`${of.red / 2} of ${of.redMax / 2} hearts`}
    className={`flex w-fit flex-wrap gap-0.5 px-1 ${nearDeath(of) ? "pulse origin-left" : ""}`}
  >
    {hearts(of).map((h, i) => (
      <HeartSign key={i} {...h} size={size} />
    ))}
  </span>
);

interface Held {
  id: string;
  name: string;
  text?: string | undefined;
  pic?: string | undefined;
  note?: string | undefined;
  card?: boolean;
}

/** Weapon, curse, relic and cards. Tapping one says what it does. */
function Hand({ of }: { of: Player }) {
  const [picked, pick] = useState<string>();
  const gear: Held[] = [];
  if (of.weapon) gear.push({ id: "weapon", ...of.weapon, note: level(of.weapon.level) });
  if (of.curse) gear.push({ id: "curse", ...of.curse, note: level(of.curse.level) });
  if (of.relic)
    gear.push({
      id: "relic",
      ...of.relic,
      note: of.relic.charge === undefined ? undefined : of.relic.charge >= 1 ? "Ready" : `${Math.floor(of.relic.charge * 100)}%`,
    });
  const cards: Held[] = of.cards.map((c, i) => ({ ...c, id: `card ${i} ${c.id}`, card: true }));
  const all = [...gear, ...cards];
  const one = all.find((h) => h.id === picked);
  return (
    <div className="plate flex min-h-0 flex-1 flex-col px-2.5 pb-1.5 pt-2">
      <div className="fade-list min-h-0 flex-1 pb-4 pt-1">
        <ul className="flex gap-1">
          {gear.map((h) => {
            const Stand = STANDS[h.id as keyof typeof STANDS];
            return (
              <li key={h.id} className="min-w-0 flex-1">
                <button
                  type="button"
                  aria-label={h.name}
                  aria-pressed={h.id === picked}
                  onClick={() => pick(h.id === picked ? undefined : h.id)}
                  className={`flex w-full flex-col items-center rounded-lg pb-0.5 ${h.id === picked ? "bg-accent/25" : ""}`}
                >
                  <span data-icon className="grid h-[58px] w-full place-items-center">
                    <Pic name={h.pic} className="h-[58px] w-[58px]" instead={<Stand size={40} />} />
                  </span>
                  <span className="h-5 text-[17px] text-accent">{h.note}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {cards.length > 0 && !one && (
          <ul className="flex flex-wrap gap-1 pt-2">
            {cards.map((h) => (
              <li key={h.id}>
                <button type="button" aria-label={h.name} data-icon onClick={() => pick(h.id)} className="grid h-[72px] w-[48px] place-items-center">
                  <Pic name={h.pic} className="h-[72px] w-[48px]" instead={<CardSign size={64} />} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {one && (
          <button type="button" onClick={() => pick(undefined)} className="flex w-full flex-col pt-2 text-left">
            <b className="block font-display text-[21px] leading-tight text-accent">{one.name}</b>
            {one.text && <span className="block text-[18px]">{one.text}</span>}
          </button>
        )}
        {!one && cards.length === 0 && <p className="mt-2 text-[17px] text-muted">No tarot cards yet.</p>}
      </div>
    </div>
  );
}

const level = (n: number | undefined) => (n === undefined ? undefined : `Level ${n}`);
