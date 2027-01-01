import { useState } from "react";
import { fraction } from "@mods/ui";
import { findFiend } from "../art/tables.ts";
import { FIEND_PICTURE } from "../data/fiends.ts";
import { painting } from "../data/places.ts";
import {
  letterOf,
  mayTell,
  isCid,
  pickTarget,
  turnPicture,
  turnsLeft,
  weakTo,
  whoCanHit,
  type Answer,
  type Battle,
  type Enemy,
  type Fight,
  type Party,
} from "../logic/battle.ts";
import { Painting, Pic, useTables, usePicture } from "../parts/art.tsx";
import { Bar, Panel, Tag } from "../parts/bar.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { ELEMENT_NAMES, Orbs } from "../parts/orb.tsx";
import { useSettings } from "../parts/settings.ts";
import type { Element } from "../protocol.ts";

const number = (n: number) => n.toLocaleString("en");

interface Props {
  battle: Battle;
  party: Party | undefined;
  room: number | undefined;
  fight: Fight;
}

export function BattleScreen({ battle: sent, party, room, fight }: Props) {
  const battle = { ...sent, turns: turnsLeft(sent, fight) };
  const [tapped, tap] = useState<number>();
  const { hints, weakness } = useSettings();
  const tables = useTables();
  const enemy = pickTarget(battle, tapped);
  const fiend = enemy && findFiend(tables, enemy.name, enemy.maxHp);
  const over = !enemy && fight.met.length > 0;
  const when = hints ? weakness : "scan";
  const told = enemy !== undefined && mayTell(battle, enemy, when, fiend?.sensor !== undefined);
  // Scan has a longer text than Sensor.
  const advice = told ? (when === "always" || enemy.scanned ? fiend?.advice : fiend?.sensor) : undefined;
  const answer = hints && enemy && told ? whoCanHit(battle, enemy, party) : undefined;
  return (
    <main className="absolute inset-0 flex">
      <Painting
        place={room === undefined ? undefined : painting(room, true)}
        shade="linear-gradient(90deg,#070d24cc 0,#070d2466 45%,#070d2422 75%),linear-gradient(#070d2400 35%,#070d24e0 80%)"
      />
      {(enemy || !over) && <Turns battle={battle} fight={fight} target={enemy?.slot} onTap={tap} />}
      {enemy ? (
        <section className="relative flex min-w-0 flex-1 flex-col gap-1.5 p-1.5 pl-0">
          <div className="relative shrink-0 grow">
            {fiend && FIEND_PICTURE[fiend.id] && (
              <Pic
                name={`fiend:${FIEND_PICTURE[fiend.id]}`}
                className="absolute -top-1 right-0 max-h-[205px] w-[46%] max-w-[190px] object-contain object-top brightness-110 drop-shadow-[0_12px_16px_#000c]"
              />
            )}
            <Target enemy={enemy} letter={letterOf(enemy.slot, fight)} told={told} sensor={battle.sensor} />
            {!hints && !told && <HintsOff className="relative mt-1 px-1" />}
          </div>
          {answer && <Hit answer={answer} weak={weakTo(enemy)} />}
          {!hints && <Members party={battle.party} />}
          {advice && (
            <Panel n={5} className="flex max-h-[170px] min-h-[72px] flex-col px-2.5 pb-1 pt-2">
              <Tag kind="game" />
              <p className="scroll fades say mt-0.5 min-h-0 text-[17px] leading-[21px]">{advice}</p>
            </Panel>
          )}
        </section>
      ) : (
        <p className="say relative self-center p-6 text-[26px] leading-[30px]">{over ? "No enemies left" : "The battle is starting"}</p>
      )}
    </main>
  );
}

function Target({ enemy, letter, told, sensor }: { enemy: Enemy; letter: string | undefined; told: boolean; sensor: boolean }) {
  const weak = weakTo(enemy);
  const list = (elements: Element[]) => elements.map((e) => ELEMENT_NAMES[e]).join(", ");
  const others = [
    ["Absorbs", enemy.absorbs],
    ["Immune to", enemy.immune],
    ["Resists", enemy.resists],
  ] as const;
  return (
    <div className="say relative">
      <h1 className="pl-1 pt-0.5 text-[28px] leading-[32px]">
        {enemy.name ?? "Enemy"} {letter && <span className="text-accent">{letter}</span>}
      </h1>
      {!told ? (
        <p className="mt-2 max-w-[200px] pl-1 text-muted">{sensor ? "Sensor shows nothing here." : "Scan or Sensor shows more here."}</p>
      ) : (
        <>
          <div className="mt-1 w-[150px] pl-1.5">
            <div className="health" role="meter" aria-label="Health" aria-valuenow={enemy.hp} aria-valuemin={0} aria-valuemax={enemy.maxHp}>
              <i style={{ width: `${fraction(enemy.hp, enemy.maxHp) * 100}%` }} />
            </div>
          </div>
          <p className="mt-0.5 whitespace-nowrap pl-1.5">
            <span className="gold text-[22px]">{number(enemy.hp)}</span> <span className="text-[16px]">/ {number(enemy.maxHp)}</span>
          </p>
          <ul className="mt-1 grid gap-0.5 text-[18px] leading-[21px]">
            {weak.length ? (
              <li className="flex items-center gap-2 text-[22px] text-accent">
                <Orbs elements={weak} />
                Weak to {list(weak)}
              </li>
            ) : (
              <li className="pl-1.5 text-[22px]">No weakness</li>
            )}
            {others.map(
              ([what, elements]) =>
                elements.length > 0 && (
                  <li key={what} className="flex items-center gap-2">
                    <Orbs elements={[...elements]} />
                    <span>
                      {what} {elements.length === 5 ? "all" : list([...elements])}
                    </span>
                  </li>
                ),
            )}
            {enemy.status.includes("reflect") && <li className="pl-1.5 text-accent">Reflects spells now</li>}
          </ul>
        </>
      )}
    </div>
  );
}

/** Those in the fight, without hints in the place of what to cast. */
function Members({ party }: { party: Battle["party"] }) {
  if (!party.length) return null;
  return (
    <Panel n={5} className="shrink-0 px-2.5 py-1.5">
      <ul className="say grid gap-0.5 text-[18px] leading-[22px]">
        {party.map((m) => (
          <li key={m.slot} className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate">{m.name ?? "Ally"}</span>
            <span className={m.hp <= m.maxHp / 4 ? "text-danger" : ""}>
              {number(m.hp)}
              <span className="text-[16px] text-muted"> / {number(m.maxHp)}</span>
            </span>
            <span className="w-[72px] shrink-0 text-right text-[16px] text-muted">MP {m.mp}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Who has a spell for the weakness. It says who can, never that it is the best move. */
function Hit({ answer, weak }: { answer: Answer; weak: Element[] }) {
  if (answer.kind === "nobody") {
    return (
      <Bar look="dark" dark={290} className="h-[58px] shrink-0">
        <p className="say pl-3.5 pr-7 text-[18px] leading-[21px]">Nobody here can cast {weak.map((e) => ELEMENT_NAMES[e]).join(" or ")}</p>
      </Bar>
    );
  }
  const line = answer.kind === "bench" ? `Swap in ${answer.name ?? "an ally"}` : `${answer.name ?? "Ally"}${answer.when ? `, ${answer.when}` : ""}`;
  return (
    <Bar look="bright" dark={262} className="h-[72px] shrink-0">
      <Pic name={`face:${answer.slot}`} className="absolute -bottom-[5px] left-0.5 h-[84px] drop-shadow-[0_4px_6px_#000b]" />
      <div className="say min-w-0 flex-1 pl-[86px] portrait:pr-3">
        <p className="text-[18px] leading-[21px] text-accent landscape:max-w-[165px] landscape:truncate">{line}</p>
        <p className="text-[26px] leading-[30px]">{answer.spell}</p>
      </div>
    </Bar>
  );
}

/** The game's own order, the one acting now on top. Tap an enemy to read about it. */
function Turns({ battle, fight, target, onTap }: { battle: Battle; fight: Fight; target: number | undefined; onTap: (slot: number) => void }) {
  const turns = battle.turns.slice(0, 8);
  const first = turns[0];
  return (
    <ol
      className="relative flex h-full w-[150px] shrink-0 flex-col gap-[2px] overflow-hidden py-0.5 pr-1.5"
      data-clip
      key={first && `${battle.turns.length}${first.side}${first.slot}`}
    >
      {turns.map((turn, i) => {
        const who = turn.side === "party" ? battle.party.find((p) => p.slot === turn.slot) : battle.enemies.find((e) => e.slot === turn.slot);
        const name = who?.name ?? (turn.side === "enemy" ? "Enemy" : "Ally");
        const foe = turn.side === "enemy" && !isCid(battle.enemies.find((e) => e.slot === turn.slot));
        const label = i === 0 ? "Now" : i === 1 ? "Next" : undefined;
        return (
          <li key={i} className="slides min-h-0" style={{ flex: label ? "58 1 0" : "44 1 0", width: label ? "100%" : "92%", maxHeight: label ? 62 : 52 }}>
            <button
              type="button"
              disabled={!foe}
              onClick={() => onTap(turn.slot)}
              className={`turn h-full ${foe ? "turn-fiend" : ""} ${foe && turn.slot === target ? "outline outline-2 -outline-offset-2 outline-accent" : ""}`}
            >
              <TurnPicture turn={turn} who={who} letter={turn.side === "enemy" ? letterOf(turn.slot, fight) : undefined} />
              <span
                className={`say absolute inset-y-0 left-[9px] flex w-[78px] flex-col justify-center ${label ? "text-[19px] leading-[19px]" : "text-[17px] leading-[18px]"}`}
              >
                {label && <span className="text-[16px] leading-[17px] text-accent">{label}</span>}
                <span>{name}</span>
              </span>
            </button>
          </li>
        );
      })}
      {!turns.length && <li className="say p-2 text-[17px] text-muted">No turn order yet</li>}
    </ol>
  );
}

function TurnPicture({
  turn,
  who,
  letter,
}: {
  turn: Battle["turns"][number];
  who: { name?: string; maxHp: number; group?: number } | undefined;
  letter: string | undefined;
}) {
  const tables = useTables();
  const fiend = turn.side === "enemy" && who ? findFiend(tables, who.name, who.maxHp) : undefined;
  const cid = turn.side === "enemy" && isCid(who);
  const src = usePicture(cid ? "turn:cid" : turnPicture(turn, who?.name, fiend?.id));
  if (src) {
    const place = turn.side === "enemy" && !cid ? "50% 32%" : "center";
    return (
      <>
        <img src={src} alt="" className="fade-left absolute right-0 top-0 h-full w-[72px] object-cover" style={{ objectPosition: place }} />
        {letter && <span className="say absolute bottom-0 right-4 text-[20px] leading-[22px] text-accent">{letter}</span>}
      </>
    );
  }
  /* a boss or a lone enemy has no letter in the game; its initial here would read as one */
  if (!letter) return null;
  return (
    <span className="absolute right-6 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center">
      <i className="absolute inset-[5px] rotate-45 border border-[#ffb9a0b3] bg-[#2a0708b3]" />
      <span className="say relative text-[19px] leading-none text-accent">{letter}</span>
    </span>
  );
}
