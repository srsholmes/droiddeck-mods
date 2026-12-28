import type { TopicData } from "@mods/kit";
import { type ReactNode, useState } from "react";
import type { Art } from "../art/use-art.ts";
import { moves, story } from "../data/abilities.ts";
import { Drawn, type glyphs } from "../parts/glyph.tsx";

import { plain, quarters, time } from "../logic/words.ts";
import { Icon } from "../parts/icon.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;

/** How many the game says there are to find, on its own inventory screen. Ori starts with three life cells. */
const ALL = { life: 12, energy: 15, cells: 33, wells: 12 };
const START = 3;

/** What the game's inventory shows: cells, stones, level, what Ori has learned and found. */
export function OriScreen({ art, ori, have, onSetup }: { art: Art; ori: Topic<"ori">; have: Topic<"have">; onSetup(): void }) {
  const [open, setOpen] = useState<number>();
  const move = have?.moves.find((m) => m.id === open);
  const known = (n: number | undefined, text: (n: number) => ReactNode) => (n === undefined ? "–" : text(n));
  const big: [string, ReactNode, string, keyof typeof glyphs, string][] = [
    ["Life", known(ori?.health, quarters), known(ori?.maxHealth, (n) => `${n / 4 - START} of ${ALL.life} cells`) as string, "life", "healthUpgradeIcon"],
    [
      "Energy",
      known(ori?.energy, (n) => quarters(Math.floor(n / 5) * 2)),
      known(ori?.maxEnergy, (n) => `${Math.floor(n / 10)} of ${ALL.energy} cells`) as string,
      "energy",
      "energyUpgradeIcon",
    ],
    ["Ability cells", known(ori?.cells, String), `of ${ALL.cells}`, "cell", "abilityPointIcon"],
    ["Keystones", known(ori?.keystones, String), "", "key", "keystoneIcon"],
    ["Map stones", known(ori?.mapstones, String), "", "map", "mapstonePickupIcon"],
  ];
  const found = have?.story.flatMap((id) => (story[id] ? [{ id, ...story[id] }] : [])) ?? [];
  const facts: [string, ReactNode][] = [
    ["Complete", known(ori?.done, (n) => `${n}%`)],
    ["Wells lit", have ? `${have.wells.length} of ${ALL.wells}` : "–"],
    ["Deaths", known(ori?.deaths, String)],
    ["Time", known(ori?.minutes, time)],
  ];
  const part = ori?.xp !== undefined && ori.xpNext ? Math.min(1, ori.xp / ori.xpNext) : undefined;
  return (
    <div className="page flex flex-col gap-2 px-3 pb-3 pt-3">
      <div className="flex items-center gap-3 pl-1">
        <p className="shade name shrink-0">Level {ori?.level ?? "–"}</p>
        <div className="h-[8px] flex-1 overflow-hidden rounded-full bg-ground/70 ring-1 ring-ink/30">
          {part !== undefined && <div className="h-full rounded-full bg-gradient-to-r from-[#5fb4ff] to-[#e8f7ff]" style={{ width: `${part * 100}%` }} />}
        </div>
        <p className="shade text-[16px] text-muted">{ori?.xp !== undefined && ori.xpNext ? `${ori.xp} / ${ori.xpNext}` : ""}</p>
        <button type="button" onClick={onSetup} className="-my-1 grid min-h-touch min-w-touch place-items-center opacity-70">
          <Drawn glyph="setup" mark="" className="h-6 w-6" />
          <span className="spoken">Setup</span>
        </button>
      </div>
      <div className="flex justify-between gap-1">
        {big.map(([name, value, more, glyph, texture]) => (
          <div key={name} className="shade flex min-w-0 flex-1 flex-col items-center text-center leading-tight">
            <p className="flex items-center gap-1">
              <Icon art={art} texture={texture} glyph={glyph} className="h-[34px] w-[34px]" />
              <b className="text-[24px] font-extrabold">{value}</b>
            </p>
            <p className="text-[15px]">{name}</p>
            <p className="text-[15px] text-muted">{more}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-wrap content-center items-center justify-center gap-x-3 gap-y-3">
        {!have?.moves.length && <p className="shade text-muted">{have?.abilities.length === 0 ? "Nothing learned yet" : "Waiting for what Ori has learned"}</p>}
        {have?.moves.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-label={plain(m.name)}
            aria-pressed={open === m.id}
            onClick={() => setOpen(open === m.id ? undefined : m.id)}
            className={`medal h-[60px] w-[60px] ${open === m.id ? "medal-gold" : ""}`}
          >
            <Icon art={art} texture={moves[m.id]?.texture} glyph="light" letter={plain(m.name)} className="h-[52px] w-[52px] text-[18px]" />
          </button>
        ))}
      </div>
      <div className="shade grid h-[44px] place-items-center text-center text-[17px] leading-tight">
        {move ? (
          <p className="line-clamp-2">
            <b className="font-extrabold">{plain(move.name)}</b> {move.text && <span className="text-muted">· {plain(move.text)}</span>}
          </p>
        ) : found.length > 0 ? (
          <p className="flex flex-wrap items-center justify-center gap-x-3 text-[16px]">
            {found.map((f) => (
              <span key={f.id} className="flex items-center gap-1">
                {f.texture && art.url(f.texture) && <img data-icon src={art.url(f.texture)} alt="" className="h-[24px] w-[24px] object-contain" />}
                {f.name}
              </span>
            ))}
          </p>
        ) : (
          have && have.moves.length > 0 && <p className="text-[16px] text-muted">Tap a move to see how it works</p>
        )}
      </div>
      <dl className="shade flex justify-around">
        {facts.map(([name, value]) => (
          <div key={name} className="text-center leading-tight">
            <dd className="text-[19px] font-extrabold">{value}</dd>
            <dt className="text-[15px] text-muted">{name}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
}
