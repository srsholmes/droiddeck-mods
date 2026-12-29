import { useState } from "react";
import { usePicture } from "../art/index.tsx";
import { finished, learning, type Lesson } from "../logic/abilities.ts";
import { Backdrop, Bar, Glove, ItemIcon, Portrait, Stone } from "../parts/index.tsx";
import type { Member } from "../protocol.ts";
import { useSettings } from "../settings.ts";

/** One person at a time: what they are about to learn, and what is finished with. */
export function AbilitiesScreen({ members }: { members: Member[] }) {
  const { hints } = useSettings();
  const [picked, setPicked] = useState<number | null>(null);
  const member = members.find((m) => m.id === picked) ?? members.find((m) => learning(m).length > 0) ?? members[0];
  if (!member)
    return (
      <main className="relative isolate grid h-full place-items-center">
        <Backdrop who={0} dim={0.4} />
        <p className="shade font-display text-3xl">Nobody with you</p>
      </main>
    );
  const [first, ...next] = learning(member);
  const done = finished(member);
  return (
    <main className="relative isolate flex h-full flex-col gap-1.5 p-2">
      <Backdrop who={member.id} dim={0.5} />
      <nav className="flex h-[112px] shrink-0 items-end justify-center gap-2">
        {members.map((m) => {
          const on = m.id === member.id;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(m.id)}
              className={`flex w-[92px] flex-col items-center ${on ? "" : "opacity-75"}`}
            >
              <Portrait face={m.face} name={m.name} className={on ? "h-[84px] w-[74px]" : "h-[70px] w-[62px]"} ring={on ? 13 : 10} />
              <span className={`shade w-full truncate text-center ${on ? "font-display text-[22px]" : "text-[19px]"}`}>{m.name}</span>
            </button>
          );
        })}
      </nav>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {first ? (
          <Closest lesson={first} />
        ) : (
          <Stone hero className="shrink-0">
            <p className="px-5 py-4 font-display text-[25px] leading-tight">
              {member.learns ? "All learned from this gear" : `${member.name} learns nothing from gear`}
            </p>
          </Stone>
        )}
        {hints &&
          !first &&
          member.spares.map((s) => <Row key={`spare ${s.name}`} lesson={{ item: s, ...(s.teaches[0] && { ability: s.teaches[0] }), left: 0 }} kind="spare" />)}
        {next.map((l) => (
          <Row key={`${l.item.name} ${l.ability?.name}`} lesson={l} kind="learning" />
        ))}
        {member.learns && done.map((l) => <Row key={`done ${l.item.slot} ${l.item.name}`} lesson={l} kind={hints ? "done" : "learned"} />)}
      </div>
    </main>
  );
}

function Closest({ lesson: { item, ability, left } }: { lesson: Lesson }) {
  if (!ability) return null;
  return (
    <Stone hero className="shrink-0">
      <Glove className="left-0 top-1/2 -translate-y-1/2" />
      <div className="flex items-center gap-3 py-2 pl-[58px] pr-4">
        <ItemIcon icon={item.icon} className="h-[70px] w-[70px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[19px] font-medium text-muted">{item.name}</p>
          <p className={`truncate font-display leading-tight ${ability.name.length > 14 ? "text-[25px]" : "text-[32px]"}`}>{ability.name}</p>
          <div className="mt-1 flex items-center gap-3">
            <div className="flex-1">
              <Bar label={ability.name} value={ability.ap} max={ability.max} />
            </div>
            <p className="text-[23px] leading-none text-accent">{left} AP to go</p>
          </div>
        </div>
      </div>
    </Stone>
  );
}

/** "done" and "spare" are advice, so they only come with hints. */
const SAYS = { learned: "Learned", done: "Safe to swap", spare: "Put this on" } as const;

function Row({ lesson: { item, ability, left }, kind }: { lesson: Lesson; kind: "learning" | "learned" | "done" | "spare" }) {
  const stars = usePicture("stars.png");
  return (
    <Stone className="shrink-0">
      <div className="flex min-h-[64px] items-center gap-3 px-4 py-1.5">
        <ItemIcon icon={item.icon} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-medium text-muted">{item.name}</p>
          <p className="truncate text-[24px]">{ability?.name ?? "Teaches nothing"}</p>
        </div>
        <div className="w-[136px] shrink-0">
          <p className="text-[20px] text-accent">{kind === "learning" ? `${left} AP to go` : (ability || kind !== "learned") && SAYS[kind]}</p>
          {kind === "learning" && ability && <Bar label={ability.name} value={ability.ap} max={ability.max} />}
          {(kind === "done" || kind === "learned") && ability && stars && <img src={stars} alt="" className="h-6" />}
        </div>
      </div>
    </Stone>
  );
}
