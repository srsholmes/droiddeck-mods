import type { TopicData } from "@mods/kit";
import type { Names } from "../art/battle.ts";
import { useTopic } from "../companion.ts";
import { elements, health } from "../logic/party.ts";
import type { protocol } from "../protocol.ts";
import { Bar } from "./bar.tsx";
import { nameOf } from "./people.tsx";

/** The ones on the field, in one glance. */
export function PartyStrip({ names }: { names: Names | undefined }) {
  const members = useTopic("party")?.members.filter((m) => m.field) ?? [];
  if (!members.length) return null;
  return (
    <div className="plate flex gap-3 px-2.5 pb-2.5 pt-1.5">
      {members.slice(0, 4).map((m) => {
        const low = m.hp !== undefined && !!m.maxHp && ["low", "down"].includes(health(m.hp, m.maxHp));
        return (
          <div key={m.id} className="min-w-0 flex-1">
            <p className="flex items-baseline gap-1">
              <span className="min-w-0 flex-1 truncate text-[17px] tracking-tight">{nameOf(m.id, names)}</span>
              <span className={`text-[19px] tabular-nums ${low ? "text-danger" : ""}`}>{m.hp ?? "?"}</span>
            </p>
            <Bar now={m.hp} max={m.maxHp} className="mt-0.5" />
          </div>
        );
      })}
    </div>
  );
}

type Foe = TopicData<typeof protocol, "target">["foes"][number];
/** Whom you aim at. The game shows its health as a bar; numbers and weaknesses are hints. */
export function TargetPlate({ foe, hints, names }: { foe: Foe; hints: boolean; names: Names | undefined }) {
  const told = [
    ["weak to", foe.weak, "text-good"],
    ["halves", foe.half, "text-muted"],
    ["immune to", foe.immune, "text-muted"],
    ["absorbs", foe.absorb, "text-danger"],
  ] as const;
  const known = told.filter(([, bits]) => bits);
  return (
    <div className="plate min-w-0 flex-1 px-3.5 pb-2 pt-1">
      <p className="flex items-baseline gap-2">
        <span className="title struck text-[18px]">{hints && foe.level !== undefined ? `Level ${foe.level}` : "Target"}</span>
        <span className="soft min-w-0 flex-1 truncate text-right text-[17px]">
          {hints ? (
            <span className="tabular-nums text-ink">
              {foe.hp} / {foe.maxHp}
            </span>
          ) : (
            foe.by.map((id) => nameOf(id, names)).join(", ")
          )}
        </span>
      </p>
      <Bar now={foe.hp} max={foe.maxHp} look="foe" className="mt-0.5" />
      {hints && known.length > 0 && (
        <p className="pt-1 text-[17px] leading-[20px]">
          {known.map(([words, bits, colour], i) => (
            <span key={words} className={colour}>
              {i > 0 && <span className="text-muted"> · </span>}
              {words} {elements(bits, names).join(", ")}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
