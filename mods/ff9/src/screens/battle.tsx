import { useState, type ReactNode } from "react";
import { useCell } from "../art/index.tsx";
import { tipFor } from "../data/tips.ts";
import { focus, groups, isBoss, plan, type BestMove } from "../logic/fight.ts";
import { odds, stealLands, type Loot } from "../logic/steal.ts";
import { Backdrop, Bar, cardName, FULL_TRANCE, Glove, ItemIcon, Mark, Portrait, Stone } from "../parts/index.tsx";
import type { Battle, Element, Enemy, Fighter } from "../protocol.ts";
import { change, useSettings } from "../settings.ts";
import { PlainBattle } from "./plain-battle.tsx";

const COLOURS: Record<Element, string> = {
  Fire: "#ffb08a",
  Ice: "#aee6ff",
  Thunder: "#fff08a",
  Earth: "#e0c08c",
  Water: "#9cc4ff",
  Wind: "#b8f0b4",
  Holy: "#fffbe0",
  Shadow: "#d4b4f4",
};

interface Props {
  battle: Battle;
  turn?: number | undefined;
}

export function BattleScreen(props: Props) {
  return useSettings().hints ? <FullBattle {...props} /> : <PlainBattle {...props} />;
}

function FullBattle({ battle, turn }: Props) {
  const [held, setHeld] = useState<number | null>(null);
  const { advice, story, bestMove: guided } = useSettings();
  const enemy = focus(battle, held);
  const card = useCell("cards.png", cardName(enemy));
  const lead = battle.party.find((f) => f.thief) ?? battle.party[0];
  if (!enemy)
    return (
      <main className="relative isolate grid h-full place-items-center">
        <Backdrop who={lead?.id ?? 0} dim={0.6} />
        <p className="shade p-4 text-center font-display text-3xl">No target right now</p>
      </main>
    );

  const tip = tipFor(battle.scene);
  const { now, thief, loot, move, ...planned } = plan(battle, enemy, tip?.avoid, turn);
  const hero = guided ? planned.hero : null;
  const [best, ...others] = loot;
  const lands = thief ? stealLands(thief, enemy.level, battle.alwaysSteal) : 0;
  const waiting = !thief && battle.party.find((f) => f.thief && f.up);
  const cardOdds = (l: Loot) => (thief ? oddsOf(l, lands) : waiting ? `${waiting.name} can't act` : "Can be stolen");
  const rest = hero === "steal" ? others : loot;
  const crowd = groups(battle.enemies);
  const shown = crowd.find((g) => g.ids.includes(enemy.id));
  // Without a picture of the enemy there is room for the Trance gauges next to its name.
  const pictured = !!enemy.face || !!card;
  const below = pictured && crowd.length === 1;
  const text = advice === "facts" ? undefined : (story === "all" && tip?.spoiler) || tip?.text;
  return (
    <main className="relative isolate flex h-full flex-col gap-1.5 overflow-hidden p-2">
      <Backdrop who={lead?.id ?? 0} dim={0.62} />
      <Header enemy={enemy} count={shown?.ids.length ?? 1} boss={isBoss(battle, enemy)} card={card}>
        {!pictured && <Trance battle={battle} place="header" />}
      </Header>
      {crowd.length > 1 && (
        <nav className="flex shrink-0 gap-1.5">
          {crowd.map((g) => (
            <button
              key={g.ids[0]}
              type="button"
              aria-pressed={g === shown}
              onClick={() => setHeld(g === shown && held !== null ? null : (g.ids[0] ?? null))}
              className="pick h-11 min-w-0 flex-1 truncate px-2"
            >
              {g.label}
              {g.ids.length > 1 && ` × ${g.ids.length}`}
            </button>
          ))}
        </nav>
      )}
      {hero === "steal" && best && thief && <StealFirst loot={best} lands={lands} thief={thief} turn={!!now} />}
      {hero === "move" && move && <MoveNow best={move} turn={!!now} robbed={loot.length === 0} />}
      {hero === null && loot.length === 0 && (
        <Stone className="shrink-0">
          <p className="px-5 py-4 font-display text-[27px]">{enemy.steals.some((s) => s.rate > 0) ? "Nothing left to steal" : "Nothing to steal"}</p>
        </Stone>
      )}
      {rest.length > 0 && (
        <div className="flex shrink-0 gap-1.5">
          {rest.slice(0, 3).map((l) => (
            <StealCard key={l.name + l.rate} loot={l} odds={cardOdds(l)} tight={rest.length > 2} />
          ))}
        </div>
      )}
      {(text || below) && (
        <div className="flex shrink-0 gap-1.5 portrait:flex-col">
          {text && (
            <Stone className="min-w-0 flex-[3]">
              <div className="px-4 py-1.5">
                <Mark kind="guide" />
                <p className="text-[19px]">{text}</p>
              </div>
            </Stone>
          )}
          {below && <Trance battle={battle} place={text ? "corner" : "row"} />}
        </div>
      )}
    </main>
  );
}

interface HeaderProps {
  enemy: Enemy;
  /** How many just like it there are. */
  count: number;
  boss: boolean;
  card: ReturnType<typeof useCell>;
  children: ReactNode;
}

function Header({ enemy, count, boss, card, children }: HeaderProps) {
  const words = (elements: Element[]) =>
    elements.map((e, i) => (
      <span key={e} style={{ color: COLOURS[e] }}>
        {i > 0 && ", "}
        {e}
      </span>
    ));
  const quiet = [
    ["Heals from", enemy.absorbs],
    ["No effect", enemy.immune],
    ["Halves", enemy.halves],
  ] as const;
  const showLands = boss && enemy.lands.length > 0;
  return (
    <header className={`flex min-h-0 flex-1 items-center gap-3 ${children ? "portrait:flex-wrap portrait:content-start" : "portrait:pt-[52px]"}`}>
      {enemy.face ? (
        <Portrait face={enemy.face} name={enemy.name} className="aspect-[3/4] h-full max-h-40 min-h-20 portrait:max-h-32" ring={16} />
      ) : (
        card && (
          <span
            aria-hidden
            className="h-full max-h-44 min-h-20 shrink-0 drop-shadow-[0_0_14px_rgb(255_190_225/0.35)]"
            style={{ ...card.style, aspectRatio: String(card.ratio) }}
          />
        )
      )}
      <div className={`shade min-w-0 flex-1 ${children ? "portrait:basis-full" : ""}`}>
        <h1 className={`font-display leading-none ${enemy.name.length > 13 ? "text-[27px]" : enemy.name.length > 9 ? "text-[34px]" : "text-[44px]"}`}>
          {enemy.name}
        </h1>
        <p className="mt-0.5 text-[19px] font-medium text-muted">
          {count > 1 && `${count} of them · `}Level {enemy.level} · Game data
        </p>
        {enemy.weak.length > 0 ? (
          <p className="mt-1 text-[26px] leading-tight">
            <span className="text-[19px] font-medium text-muted">Weak to </span>
            {words(enemy.weak)}
          </p>
        ) : (
          <p className="mt-1 text-[24px]">No weakness</p>
        )}
        {showLands && (
          <p className="text-[22px]">
            <span className="text-accent">{enemy.lands.slice(0, 2).join(", ")}</span> {enemy.lands.length > 1 ? "work" : "works"}
          </p>
        )}
        <p className="flex flex-wrap gap-x-3 text-[18px]">
          {quiet.map(
            ([label, elements]) =>
              elements.length > 0 && (
                <span key={label}>
                  <span className="font-medium text-muted">{label} </span>
                  {words(elements)}
                </span>
              ),
          )}
        </p>
      </div>
      {/* always in the same corner, so a second tap finds it again */}
      {!children && <BestMoveSwitch className="self-start portrait:absolute portrait:right-2 portrait:top-2" />}
      {children && (
        <div className="flex shrink-0 flex-col items-end gap-1.5 self-start portrait:w-full portrait:flex-row-reverse portrait:items-center portrait:justify-between">
          <BestMoveSwitch />
          {children}
        </div>
      )}
    </header>
  );
}

/** The same switch as on Setup, at hand in a fight. */
function BestMoveSwitch({ className = "" }: { className?: string }) {
  const { bestMove } = useSettings();
  return (
    <button
      type="button"
      aria-pressed={bestMove}
      onClick={() => change({ bestMove: !bestMove })}
      className={`pick h-12 shrink-0 px-2.5 text-[16px] leading-[17px] ${className}`}
    >
      Best move
      <br />
      {bestMove ? "on" : "off"}
    </button>
  );
}

/** One number for one try: getting past the enemy, then this item. */
const oddsOf = (l: Loot, lands: number) => odds(l.chance * lands);

function StealFirst({ loot, lands, thief, turn }: { loot: Loot; lands: number; thief: Fighter; turn: boolean }) {
  return (
    <Stone hero className="shrink-0">
      <Glove className="-left-1 top-1/2 -translate-y-1/2" />
      <div className="flex items-center gap-3 py-2 pl-[58px] pr-4">
        {turn && <Portrait face={thief.face} name={thief.name} className="h-[84px] w-[68px]" ring={11} />}
        {!turn && <ItemIcon icon={loot.icon} className="h-[72px] w-[72px]" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-medium text-muted">{turn ? `${thief.name}'s turn · Steal` : `Steal first · ${thief.name}`}</p>
          <p className={`truncate font-display leading-tight ${loot.name.length > 12 ? "text-[25px] portrait:text-[19px]" : "text-[33px]"}`}>{loot.name}</p>
          <p className="flex items-center gap-2 text-[24px] leading-none text-accent">
            {turn && <ItemIcon icon={loot.icon} className="h-7 w-7" />}
            <span className="shrink-0">{oddsOf(loot, lands)}</span>
            {loot.teaches[0] && <span className="ml-1 min-w-0 truncate text-[19px] font-medium text-muted">Teaches {loot.teaches[0]}</span>}
          </p>
        </div>
      </div>
    </Stone>
  );
}

/** "turn": the game waits for this person's command. "robbed": nothing is left to steal. */
function MoveNow({ best: { who, move }, turn, robbed }: { best: BestMove; turn: boolean; robbed: boolean }) {
  const label = turn ? `${who.name}'s turn · Best move` : who.ready === false ? `Best move, once ${who.name} is ready` : "Best move now";
  const weapon = move.elements.length > 0 ? `with ${move.name}` : robbed && who.thief ? "nothing left to steal" : "costs no MP";
  const cost = move.hp ? `−${move.hp} HP` : `${move.mp} MP`;
  const detail = move.weapon ? weapon : cost;
  return (
    <Stone hero className="shrink-0">
      <Glove className="-left-1 top-1/2 -translate-y-1/2" />
      <div className="flex items-center gap-3 py-2 pl-[58px] pr-4">
        <Portrait face={who.face} name={who.name} className="h-[84px] w-[68px]" ring={11} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-medium text-muted">{label}</p>
          <p className={`truncate font-display leading-tight ${move.name.length > 13 ? "text-[26px]" : "text-[36px] portrait:text-[29px]"}`}>
            {move.weapon ? "Attack" : move.name}
          </p>
          <p className="truncate text-[20px] font-medium text-muted first-letter:uppercase">
            {!turn && `${who.name}, `}
            {detail}
            {move.from && `, from ${move.from}`}
          </p>
        </div>
        <ItemIcon icon={move.icon} className="h-[68px] w-[68px] portrait:hidden" />
      </div>
    </Stone>
  );
}

function StealCard({ loot, odds, tight }: { loot: Loot; odds: string; tight: boolean }) {
  return (
    <Stone className="min-w-0 flex-1">
      <div className={`flex items-center gap-2 py-2 ${tight ? "px-3" : "px-4"}`}>
        {!tight && <ItemIcon icon={loot.icon} className="h-11 w-11" />}
        <div className="min-w-0">
          <p className={tight ? "text-[18px]" : "truncate text-[21px]"}>{loot.name}</p>
          <p className="text-[18px] text-accent">{odds}</p>
        </div>
      </div>
    </Stone>
  );
}

/** "header": beside the enemy's name. "row": a line of its own. "corner": next to a tip. */
function Trance({ battle, place }: { battle: Battle; place: "header" | "row" | "corner" }) {
  const people = battle.party.filter((f) => f.trance !== undefined);
  if (!people.length) return null;
  const row = place === "row";
  return (
    <Stone className={row ? "flex-1" : "shrink-0"}>
      <div className={`flex h-full items-center justify-center px-3 py-1.5 ${row ? "gap-4" : "flex-col gap-0.5"}`}>
        <p className={`font-medium text-muted ${row ? "" : "text-[17px]"}`}>Trance</p>
        <div className="flex gap-2">
          {people.map((f) => (
            <div key={f.id} className={`w-10 ${f.up ? "" : "opacity-40 grayscale"}`}>
              <Portrait face={f.face} name={f.name} className={place === "corner" ? "h-9 w-10" : "h-11 w-10"} ring={6} />
              <Bar trance label={`Trance, ${f.name}`} value={f.trance ?? 0} max={FULL_TRANCE} />
            </div>
          ))}
        </div>
      </div>
    </Stone>
  );
}
