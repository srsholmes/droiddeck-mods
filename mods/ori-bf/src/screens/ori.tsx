import type { TopicData } from "@mods/kit";
import { type ReactNode, useState } from "react";
import type { Art } from "../art/use-art.ts";
import { moves, story } from "../data/abilities.ts";
import { plain, time } from "../logic/words.ts";
import { Ground } from "../parts/forest.tsx";
import { Drawn, type glyphs } from "../parts/glyph.tsx";
import { Icon } from "../parts/icon.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;

/** How many the game says there are to find, on its own inventory screen. Ori starts with three life cells. */
const ALL = { life: 12, energy: 15, cells: 33, wells: 12 };
const START = 3;

const known = (n: number | undefined, text: (n: number) => ReactNode = String) => (n === undefined ? "–" : text(n));

/** What the game's inventory shows: cells, stones, level, what Ori has learned and found. */
export function OriScreen({ art, ori, have, onSetup }: { art: Art; ori: Topic<"ori">; have: Topic<"have">; onSetup(): void }) {
  const [open, setOpen] = useState<number>();
  const move = have?.moves.find((m) => m.id === open);
  const counts: [string, ReactNode, number | undefined, keyof typeof glyphs, string][] = [
    ["Life cells", known(ori?.maxHealth, (n) => Math.floor(n / 4) - START), ALL.life, "life", "healthUpgradeIcon"],
    ["Energy cells", known(ori?.maxEnergy, (n) => Math.floor(n / 10)), ALL.energy, "energy", "energyUpgradeIcon"],
    ["Ability cells", known(ori?.cells), ALL.cells, "cell", "abilityPointIcon"],
    ["Keystones", known(ori?.keystones), undefined, "key", "keystoneIcon"],
    ["Map stones", known(ori?.mapstones), undefined, "map", "mapstonePickupIcon"],
  ];
  const found = have?.story.flatMap((id) => (story[id] ? [{ id, ...story[id] }] : [])) ?? [];
  const facts: [string, ReactNode][] = [
    ["Complete", known(ori?.done, (n) => `${n}%`)],
    ["Wells lit", have ? `${have.wells.length} of ${ALL.wells}` : "–"],
    ["Deaths", known(ori?.deaths)],
    ["Time", known(ori?.minutes, time)],
  ];
  const part = ori?.xp !== undefined && ori.xpNext ? Math.min(1, ori.xp / ori.xpNext) : undefined;
  return (
    <div className="absolute inset-0 flex flex-col pt-2">
      <div className="beside flex min-h-0 flex-1 flex-col gap-1 px-3 pb-6">
        <div className="flex items-center gap-3 pl-1">
          <p className="shade name shrink-0">Level {ori?.level ?? "–"}</p>
          <div className="h-[12px] flex-1 overflow-hidden rounded-full bg-ground/80 ring-1 ring-ink/40">
            {part !== undefined && (
              <div
                className="h-full rounded-full bg-gradient-to-b from-[#d6efff] via-[#7cc1ff] to-[#3f7fd0] shadow-[0_0_12px_#7cc1ff]"
                style={{ width: `${part * 100}%` }}
              />
            )}
          </div>
          <p className="shade text-[16px] text-muted">{part !== undefined ? `${ori!.xp} / ${ori!.xpNext}` : ""}</p>
          <button type="button" onClick={onSetup} className="-my-1 grid min-h-touch min-w-touch place-items-center opacity-80">
            <Drawn glyph="setup" mark="" className="h-6 w-6" />
            <span className="spoken">Setup</span>
          </button>
        </div>
        <div className="flex justify-between gap-1">
          {counts.map(([name, value, all, glyph, texture]) => (
            <div key={name} className="shade flex min-w-0 flex-1 flex-col items-center text-center leading-tight">
              <p className={`flex items-center gap-1 ${value === "0" ? "opacity-60" : ""}`}>
                <Icon art={art} texture={texture} glyph={glyph} className="h-[34px] w-[34px]" />
                <span className="whitespace-nowrap">
                  <b className="text-[24px] font-extrabold">{value}</b>
                  {all && <span className="text-[15px] text-muted"> /{all}</span>}
                </span>
              </p>
              <p className="text-[15px]">{name}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap content-center items-center justify-center gap-x-3 gap-y-2">
          {!have?.moves.length && (
            <p className="shade text-muted">{have?.abilities.length === 0 ? "Nothing learned yet" : "Waiting for what Ori has learned"}</p>
          )}
          {have?.moves.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-label={plain(m.name)}
              aria-pressed={open === m.id}
              onClick={() => setOpen(open === m.id ? undefined : m.id)}
              className={`medal h-[58px] w-[58px] ${open === m.id ? "medal-gold" : ""}`}
            >
              <Icon art={art} texture={moves[m.id]?.texture} glyph="light" letter={plain(m.name)} className="h-[52px] w-[52px] text-[18px]" />
            </button>
          ))}
        </div>
        <div className="shade grid h-[42px] shrink-0 place-items-center text-center text-[17px] leading-tight">
          {move ? (
            <p className="line-clamp-2">
              <b className="font-extrabold text-accent">{plain(move.name)}</b> {plain(move.text)}
            </p>
          ) : found.length > 0 ? (
            <p className="flex flex-wrap items-center justify-center gap-x-4 text-[16px] font-extrabold">
              {found.map((f) => (
                <span key={f.id}>{f.name}</span>
              ))}
            </p>
          ) : (
            have && have.moves.length > 0 && <p className="text-[16px] text-muted">Tap a move to see how it works</p>
          )}
        </div>
      </div>
      <Ground className="facts">
        {facts.map(([name, value]) => (
          <div key={name} className="relative text-center leading-tight">
            <p className="text-[21px] font-extrabold">{value}</p>
            <p className="text-[15px] text-muted">{name}</p>
          </div>
        ))}
      </Ground>
    </div>
  );
}
