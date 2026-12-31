import { useState } from "react";
import type { TopicData } from "@mods/kit";
import { useTopic } from "../companion.ts";
import { PEOPLE, PLACES } from "../data/words.ts";
import { health, statuses, told } from "../logic/party.ts";
import { useLibrary } from "../parts/art.tsx";
import { Bar } from "../parts/bar.tsx";
import { nameOf } from "../parts/people.tsx";
import { Sign } from "../parts/sign.tsx";
import type { protocol } from "../protocol.ts";
import { Nothing } from "../parts/nothing.tsx";

type Member = TopicData<typeof protocol, "party">["members"][number];
const GEAR_SIGNS = ["weapon", "armor", "armor", "armor", "accessory"] as const;

/** Everyone at a glance, also the ones who wait; tap one for what they wear. */
export function PartyScreen() {
  const members = useTopic("party")?.members ?? [];
  const build = useTopic("build")?.members;
  const library = useLibrary();
  const names = library?.names;
  const [chosen, choose] = useState<number>();
  const open = members.find((m) => m.id === chosen) ?? members.find((m) => m.leader) ?? members[0];
  if (!open) return <Nothing title="Nobody here yet" text="The party shows once a save is loaded." />;
  const own = open.id < PEOPLE.length ? build?.find((b) => b.id === open.id) : undefined; // the record of a guest means something else
  const has = statuses(open.status, names);
  return (
    <main className="absolute inset-0 flex gap-2.5 p-2.5 portrait:flex-col">
      <ul className="plate flex min-h-0 flex-[1.15] flex-col px-1 py-1 portrait:flex-none">
        {members.slice(0, 7).map((m) => (
          <li key={m.id} className="flex min-h-[44px] max-h-[66px] flex-1">
            <button
              type="button"
              aria-label={nameOf(m.id, undefined)}
              aria-pressed={m === open}
              onClick={() => choose(m.id)}
              className={`press w-full px-2.5 text-left ${m === open ? "chosen" : ""}`}
            >
              <Row member={m} name={nameOf(m.id, names)} />
            </button>
          </li>
        ))}
      </ul>
      <section className="plate flex min-h-0 min-w-0 flex-1 flex-col px-3.5 py-2.5">
        <h1 className="title struck truncate text-[23px] leading-[27px]">{nameOf(open.id, names)}</h1>
        <p className="soft text-[17px] leading-[20px]">
          {open.level !== undefined && `Level ${open.level}`}
          {own && (
            <span className="text-accent">
              {open.level !== undefined && " · "}
              {own.lp} LP to spend
            </span>
          )}
        </p>
        <p className="min-h-[20px] pt-1 text-[17px] leading-[20px]">
          {open.status & 1 ? (
            <span className="text-danger">KO</span>
          ) : has.length ? (
            has.map((s, i) => (
              <span key={s.name} className={s.bad ? "text-danger" : "text-good"}>
                {i ? ", " : ""}
                {s.name}
              </span>
            ))
          ) : (
            <span className="soft">{told(open.status) ? "Status unknown" : "No status effects"}</span>
          )}
        </p>
        <div className="line my-1.5" />
        <ul className="scroll min-h-0 flex-1 portrait:grid portrait:grid-cols-2 portrait:content-start">
          {own
            ? own.gear.map((id, i) => (
                <li key={PLACES[i]} className="flex min-h-[41px] items-center gap-2.5">
                  <Sign of="kinds" name={GEAR_SIGNS[i] ?? "other"} size={28} className={id === null ? "opacity-30" : ""} />
                  <span className="min-w-0 leading-[19px]">
                    <span className="soft block text-[15px] leading-[15px]">{PLACES[i]}</span>
                    <span className={id === null ? "soft" : ""}>{id === null ? "Nothing" : (names?.things.get(id) ?? "Unknown")}</span>
                  </span>
                </li>
              ))
            : open.id > 5 && <li className="soft">A guest brings their own gear.</li>}
        </ul>
      </section>
    </main>
  );
}

function Row({ member: m, name }: { member: Member; name: string }) {
  const state = m.hp !== undefined && m.maxHp ? health(m.hp, m.maxHp) : "well";
  return (
    <span className={`block ${m.field ? "" : "opacity-80"}`}>
      <span className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-[20px]">{name}</span>
        {!m.field && <span className="soft text-[15px]">waits</span>}
        <span className={`text-[21px] tabular-nums ${state === "low" || state === "down" ? "text-danger" : ""}`}>{m.hp ?? "?"}</span>
        <span className="soft w-[46px] text-[16px] tabular-nums">/ {m.maxHp ?? "?"}</span>
      </span>
      <span className="flex items-center gap-2 pt-0.5">
        <Bar now={m.hp} max={m.maxHp} className="flex-[2]" />
        <Bar now={m.mp} max={m.maxMp} look="mp" className="flex-1" />
      </span>
    </span>
  );
}
