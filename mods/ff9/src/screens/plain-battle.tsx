import { useCell } from "../art/index.tsx";
import { byName, canAct } from "../logic/fight.ts";
import { HintsOff } from "../parts/hints.tsx";
import { Backdrop, Bar, cardName, FULL_TRANCE, Portrait, Stone } from "../parts/index.tsx";
import type { Battle, Enemy, Fighter } from "../protocol.ts";

/** A fight without hints: only what the game shows by itself. Who stands there, and the party's MP and Trance. */
export function PlainBattle({ battle, turn }: { battle: Battle; turn?: number | undefined }) {
  const foes = byName(battle.enemies);
  return (
    <main className="relative isolate flex h-full flex-col gap-1.5 overflow-hidden p-2">
      <Backdrop who={battle.party[0]?.id ?? 0} dim={0.62} />
      <HintsOff className="self-end" />
      <div className="flex min-h-0 flex-1 items-center justify-center gap-3">
        {foes.length === 0 && <p className="shade text-center font-display text-3xl">No target right now</p>}
        {foes.map(({ enemy, count }) => (
          <Foe key={enemy.name} enemy={enemy} count={count} alone={foes.length === 1} />
        ))}
      </div>
      {battle.party.length > 0 && (
        <Stone className="shrink-0">
          <ul className="flex gap-2 px-3 py-2.5">
            {battle.party.map((f) => (
              <Person key={f.id} who={f} turn={f.id === turn && canAct(f)} />
            ))}
          </ul>
        </Stone>
      )}
    </main>
  );
}

function Foe({ enemy, count, alone }: { enemy: Enemy; count: number; alone: boolean }) {
  const card = useCell("cards.png", cardName(enemy));
  const size = !alone ? "break-words text-[24px] portrait:text-[19px]" : enemy.name.length > 13 ? "text-[34px]" : "text-[44px]";
  return (
    <div className={`flex h-full min-w-0 flex-col items-center justify-center gap-2 ${alone ? "" : "flex-1"}`}>
      {enemy.face ? (
        <Portrait face={enemy.face} name={enemy.name} className="aspect-[3/4] min-h-0 max-h-40 flex-1" ring={16} />
      ) : (
        card && (
          <span
            aria-hidden
            className="min-h-0 max-h-44 flex-1 drop-shadow-[0_0_14px_rgb(255_190_225/0.35)]"
            style={{ ...card.style, aspectRatio: String(card.ratio) }}
          />
        )
      )}
      <h1 className={`shade w-full text-center font-display leading-none ${size}`}>
        {enemy.name}
        {count > 1 && ` × ${count}`}
      </h1>
    </div>
  );
}

function Person({ who, turn }: { who: Fighter; turn: boolean }) {
  const state = !who.up ? "Knocked out" : who.canAct === false ? "Can't act" : turn ? "Your turn" : who.ready ? "Ready" : "";
  return (
    <li className={`flex min-w-0 flex-1 flex-col items-center ${who.up ? "" : "opacity-50 grayscale"}`}>
      <Portrait face={who.face} name={who.name} className="h-[72px] w-[60px]" ring={10} />
      <p className="mt-1 w-full truncate text-center text-[20px]">{who.name}</p>
      <p className="text-[19px]">
        <span className="font-medium text-muted">MP </span>
        {who.mp}
      </p>
      <p className={`h-[20px] whitespace-nowrap text-[16px] ${turn ? "text-accent" : "font-medium text-muted"}`}>{state}</p>
      {who.trance !== undefined && (
        <div className="w-full max-w-[84px]">
          <p className="text-center text-[15px] font-medium text-muted">Trance</p>
          <Bar trance label={`Trance, ${who.name}`} value={who.trance} max={FULL_TRANCE} />
        </div>
      )}
    </li>
  );
}
