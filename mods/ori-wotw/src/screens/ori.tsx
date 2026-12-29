import type { TopicData } from "@mods/kit";
import { useState } from "react";
import type { Art } from "../art/use-art.ts";
import { abilities } from "../data/abilities.ts";
import type { Glyph } from "../data/kinds.ts";
import { shards } from "../data/shards.ts";
import { slotsOf } from "../logic/ori.ts";
import { Drawn } from "../parts/glyph.tsx";
import { Icon } from "../parts/icon.tsx";
import type { protocol } from "../protocol.ts";

const BUTTONS = ["X", "Y", "B"] as const;

/** What Ori carries: the purse, what the three buttons do, and the shards worn. */
export function OriScreen({ art, ori, onSetup }: { art: Art; ori: TopicData<typeof protocol, "ori"> | undefined; onSetup(): void }) {
  const [open, setOpen] = useState<number>();
  const slots = ori && slotsOf(ori);
  const purse: [number | undefined, string, Glyph, string][] = [
    [ori?.light, "Spirit Light", "light", "experienceIcon"],
    [ori?.ore, "Gorlek Ore", "ore", "uiOreMapIcon"],
    [ori?.keys, "Keystones", "key", "uiKeystoneMapIcon"],
  ];
  const chosen = open === undefined ? undefined : slots?.[open];
  const detail = chosen && shards[chosen.type];
  return (
    <div className="page flex flex-col px-3 pb-2 pt-3">
      <div className="flex items-start gap-1">
        <div className="flex flex-1 flex-wrap justify-around gap-x-3">
          {purse.map(([amount, name, glyph, texture]) => (
            <div key={name} className="shade flex items-center gap-1.5">
              <Icon art={art} texture={texture} glyph={glyph} className="h-[30px] w-[30px]" />
              <p className="leading-none">
                <b className="text-[20px] font-extrabold">{amount?.toLocaleString("en") ?? "–"}</b>
                <br />
                <span className="text-[15px] text-muted">{name}</span>
              </p>
            </div>
          ))}
        </div>
        <button type="button" onClick={onSetup} className="-my-1 grid min-h-touch min-w-touch place-items-center opacity-70">
          <Drawn glyph="setup" mark="" className="h-6 w-6" />
          <span className="spoken">Setup</span>
        </button>
      </div>

      <div className="flex flex-1 items-center justify-around">
        {BUTTONS.map((button, i) => {
          const id = ori?.buttons?.[i];
          const ability = id ? abilities[id] : undefined;
          return (
            <figure key={button} className="flex w-1/3 flex-col items-center gap-2 text-center">
              <span className={`medal h-[100px] w-[100px] ${id ? "" : "medal-empty"}`}>
                {ability && <Icon art={art} texture={ability.texture} glyph="light" letter={ability.name} className="h-[82px] w-[82px] text-[24px]" />}
                <b
                  data-over
                  className="absolute -bottom-0.5 -right-0.5 grid h-7 w-7 place-items-center rounded-full bg-ground text-[17px] font-extrabold ring-1 ring-ink/50"
                >
                  {button}
                </b>
              </span>
              <figcaption className={`shade font-display text-[17px] leading-tight ${id ? "" : "text-muted"}`}>
                {ability?.name ?? (id === 0 ? "Empty" : id ? "Something new" : "Unknown")}
              </figcaption>
            </figure>
          );
        })}
      </div>

      <div className="flex justify-center gap-x-1">
        {slots?.map((slot, i) => {
          const shard = slot && shards[slot.type];
          return (
            <button
              key={i}
              type="button"
              disabled={!slot}
              aria-label={slot ? (shard?.name ?? "Unknown shard") : "Empty slot"}
              aria-pressed={open === i}
              onClick={() => setOpen(open === i ? undefined : i)}
              className="flex min-w-[44px] max-w-[92px] flex-1 flex-col items-center gap-1 text-center"
            >
              <span className={`medal h-[44px] w-[44px] ${slot ? (open === i ? "medal-gold" : "") : "medal-empty"}`}>
                {slot && (
                  <Icon art={art} texture={shard?.texture ?? "ShardUnknown"} glyph="shard" letter={shard?.name} className="h-[34px] w-[34px] text-[13px]" />
                )}
              </span>
              {slots.length <= 5 && (
                <span className={`shade text-[15px] leading-tight ${slot ? "" : "text-muted"}`}>{slot ? (shard?.name ?? "Unknown") : "Empty"}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="shade mt-1 grid h-[24px] place-items-center text-center text-[16px] text-muted">
        {chosen ? (
          <span>
            <b className="font-extrabold text-ink">{detail?.name ?? "Unknown shard"}</b>
            {chosen.level > 1 && ` ${"I".repeat(chosen.level)}`} · {detail?.does ?? "not in this page's list"}
          </span>
        ) : slots ? (
          slots.some(Boolean) ? (
            "Tap a shard to see what it does"
          ) : (
            "No shards worn"
          )
        ) : (
          "Shards unknown"
        )}
      </p>
    </div>
  );
}
