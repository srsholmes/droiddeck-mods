import { useState, type ReactNode } from "react";
import type { Member } from "../logic/battle.ts";
import { closest, lessons } from "../logic/magic.ts";
import type { Tables } from "../logic/tables.ts";
import { Footer, Gold, Quiet } from "../parts/footer.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { Face } from "../parts/sprite.tsx";
import { Stage } from "../parts/stage.tsx";

/** What the espers are teaching, and who is nearly there. */
export function MagicScreen({ party, tables, hints, menu }: { party: Member[]; tables?: Tables; hints: boolean; menu: ReactNode }) {
  const next = hints && tables && closest(party, tables);
  const [picked, setPicked] = useState<number>();
  const member = party.find((m) => m.id === picked) ?? (next ? next.member : undefined) ?? party[0];
  const list = member && tables ? lessons(member, tables) : [];
  // Without hints espers are not named before somebody carries one: the story brings them.
  const espers = hints || party.some((m) => m.esper);
  const spells = (tables ? (member?.skills ?? []) : []).flatMap(([id, percent]) => {
    const s = tables!.skills.get(id);
    return s?.kind === "magic" && percent >= 100 ? [s.name] : [];
  });
  const ap = (n: number) => `${n} Magic AP`;

  return (
    <Stage>
      <div className="flex min-h-0 flex-1 gap-3">
        <nav className="flex w-[43%] flex-col gap-2 overflow-y-auto">
          {party.map((m) => {
            const active = m === member;
            const esper = m.esper ? (tables?.names.get(m.esper) ?? "Esper") : espers ? "No esper" : m.level ? `Level ${m.level}` : "";
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPicked(m.id)}
                className={`flex min-h-[58px] items-center gap-2 rounded-lg border-2 p-1 text-left ${active ? "window" : "border-transparent bg-black/30"}`}
              >
                <Face id={m.id} name={m.name} className="h-12 w-12" />
                <span className="min-w-0">
                  <span className="block truncate text-xl leading-tight">{m.name ?? "No name"}</span>
                  <span className="block truncate text-[17px] text-muted">{esper}</span>
                </span>
              </button>
            );
          })}
        </nav>
        <section className="window min-w-0 flex-1 overflow-y-auto px-3 py-2">
          <h1 className="font-display text-[22px]">{(member?.esper && tables?.names.get(member.esper)) || (hints ? "No esper" : "Spells")}</h1>
          {!member?.esper && hints && <Quiet>Give {member?.name ?? "this member"} an esper to learn its spells.</Quiet>}
          {!member?.esper &&
            !hints &&
            (spells.length ? (
              <p className="text-xl leading-snug">{spells.join(", ")}</p>
            ) : (
              <Quiet>{tables ? "No spells yet." : "Spell names need the game's own files."}</Quiet>
            ))}
          {member?.esper && !list.length && <Quiet>{tables ? "It teaches nothing." : "Spell names need the game's own files."}</Quiet>}
          <ul className="mt-1 flex flex-col gap-2">
            {list.map((l) => (
              <li key={l.spell}>
                <p className="flex items-baseline justify-between gap-2 text-xl">
                  <span className={l.points ? "" : "text-muted"}>{l.name}</span>
                  <span className="shrink-0 text-[17px] text-muted">{l.points ? ap(l.points) : "Learned"}</span>
                </p>
                {l.points > 0 && (
                  <div
                    className="h-2.5 rounded-full bg-black/50"
                    role="meter"
                    aria-label={l.name}
                    aria-valuenow={l.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="h-full rounded-full bg-gradient-to-b from-[#fff0b0] to-[#e98b3a]" style={{ width: `${l.percent}%` }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Footer menu={menu}>
        {!hints ? (
          <>
            <Quiet>
              {list.length
                ? `Learned here: ${list.filter((l) => !l.points).length} of ${list.length}.`
                : spells.length
                  ? `${spells.length} learned.`
                  : "Nothing learned."}
            </Quiet>
            <HintsOff />
          </>
        ) : next ? (
          <>
            <Gold>
              {next.member.name ?? "One member"} is closest: {next.lesson.name}
            </Gold>
            <Quiet>{ap(next.lesson.points)} to go.</Quiet>
          </>
        ) : (
          <Quiet>
            {party.some((m) => m.esper)
              ? tables
                ? "These espers have nothing left to teach. Swap them."
                : "Spell names need the game's own files."
              : "Nobody carries an esper."}
          </Quiet>
        )}
      </Footer>
    </Stage>
  );
}
