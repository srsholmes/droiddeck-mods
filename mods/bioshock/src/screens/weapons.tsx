import type { TopicData } from "@mods/kit";
import { found } from "../logic/ammo.ts";
import { Icon } from "../parts/art.tsx";
import type { protocol } from "../protocol.ts";
import { MessageScreen } from "./message.tsx";

type Weapon = TopicData<typeof protocol, "weapons">["list"][number];

/** The weapon in the hand large, the others below, each with every kind of ammunition found for it. */
export function WeaponsScreen({ list, known }: { list: readonly Weapon[]; known: readonly string[] }) {
  if (!list.length) return <MessageScreen title="No weapons yet" text="What you pick up shows here, with its ammunition." />;
  const held = list.find((w) => w.held);
  const others = list.filter((w) => w !== held);
  const roomy = others.length <= 4;
  return (
    <main className="scroll h-full px-2 pb-2 pt-1">
      {held && <Held weapon={held} known={known} />}
      <ul className="grid grid-cols-2 gap-x-1.5 gap-y-1 pt-1 portrait:grid-cols-1">
        {others.map((w, i) => (
          <li key={`${w.id}${i}`} className={`slab flex items-center gap-2 px-2 ${roomy ? "h-[78px]" : "h-[64px]"}`}>
            <Icon name={w.id} label={w.name} size={roomy ? 58 : 46} />
            <div className="min-w-0 flex-1">
              <h2 className={`truncate ${roomy ? "text-[18px] leading-[22px]" : "text-[17px] leading-[20px]"}`}>{w.name}</h2>
              <div className="flex items-center gap-1.5">
                {found(w, known).map((a) => (
                  <span key={a.id} aria-label={a.name} className="flex items-center gap-0.5">
                    <Icon name={a.id} label={a.name} size={27} className={a.n === 0 ? "opacity-40" : ""} />
                    <b className={`min-w-[20px] text-[19px] tabular-nums leading-none ${a.n === 0 ? "text-muted" : ""}`}>{a.n}</b>
                  </span>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}

function Held({ weapon, known }: { weapon: Weapon; known: readonly string[] }) {
  const { id, name, loaded } = weapon;
  const ammo = found(weapon, known);
  return (
    <section className="plate relative flex h-[118px] items-stretch">
      <span className="absolute left-[55px] top-[18px]">
        <Icon name={id} label={name} size={82} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 pl-[164px] pr-4 portrait:pl-[158px] portrait:pr-3">
        <h1 className="flex items-baseline justify-between gap-3">
          <span data-over className="min-w-0 truncate font-display text-[30px] leading-[32px]">
            {name}
          </span>
          {loaded !== undefined && (
            <span className="flex min-w-0 max-w-[55%] shrink-0 items-baseline gap-2 leading-none">
              <span data-over className="min-w-0 truncate text-[18px] leading-[24px] portrait:hidden">
                {ammo.find((a) => a.in)?.name ?? "loaded"}
              </span>
              <b className="text-[28px] tabular-nums text-neon">{loaded}</b>
            </span>
          )}
        </h1>
        {ammo.length > 0 && (
          <ul className="flex gap-2 portrait:gap-0">
            {ammo.map((a) => (
              <li key={a.id} aria-label={a.name} className={`flex h-[48px] items-center gap-2 px-2 portrait:gap-1 portrait:px-1 ${a.in ? "ammo-in" : ""}`}>
                <Icon name={a.id} label={a.name} size={38} className={`portrait:!h-[27px] portrait:!w-[27px] ${a.n === 0 ? "opacity-40" : ""}`} />
                <b className={`text-[27px] tabular-nums leading-none portrait:text-[21px] ${a.n === 0 ? "text-muted" : ""}`}>{a.n}</b>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
