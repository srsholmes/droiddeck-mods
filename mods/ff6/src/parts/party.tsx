import { fraction } from "@mods/ui";
import type { Member } from "../logic/battle.ts";
import { Quiet } from "./footer.tsx";

const low = (m: Member) => m.hp !== undefined && m.maxHp !== undefined && m.hp <= m.maxHp / 4;

/** Everyone's HP in two short rows. */
export function PartyLine({ party }: { party: Member[] }) {
  if (!party.length) return <Quiet>The game has not said who is in the party.</Quiet>;
  return (
    <ul className="grid grid-cols-2 gap-x-4 text-[17px]">
      {party.map((m) => (
        <li key={m.id} className="flex items-baseline justify-between gap-1">
          <span className="truncate text-muted">{m.name ?? "No name"}</span>
          <span className={`tabular-nums ${low(m) ? "text-danger" : ""}`}>{m.hp ?? "?"}</span>
        </li>
      ))}
    </ul>
  );
}

/** Everyone's HP and MP with bars, for a fight. */
export function PartyBars({ party }: { party: Member[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {party.map((m) => (
        <li key={m.id}>
          <p className="flex items-baseline justify-between gap-2 text-[17px] leading-tight">
            <span className="truncate">{m.name ?? "No name"}</span>
            <span className="shrink-0 tabular-nums text-muted">
              <span className={`text-xl leading-tight ${low(m) ? "text-danger" : "text-ink"}`}>{m.hp ?? "?"}</span>
              {m.maxHp !== undefined && `/${m.maxHp}`}
              {m.mp !== undefined && ` · ${m.mp} MP`}
            </span>
          </p>
          <div className="h-2 rounded-full bg-black/70" role="meter" aria-label="HP" aria-valuenow={m.hp} aria-valuemin={0} aria-valuemax={m.maxHp}>
            <div
              className="h-full rounded-full bg-gradient-to-b from-[#fff0b0] to-[#e98b3a]"
              style={{ width: `${fraction(m.hp ?? 0, m.maxHp ?? 0) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
