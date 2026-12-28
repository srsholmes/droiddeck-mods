import { useState, type ReactNode } from "react";
import { fraction } from "@mods/ui";
import { ELEMENTS } from "../data/elements.ts";
import { BOSS_TIPS } from "../data/tips.ts";
import { usePicture } from "../art/hooks.ts";
import { advice, effects, firstEnemy, steal, type Effect, type Enemy, type Member } from "../logic/battle.ts";
import type { Tables } from "../logic/tables.ts";
import { Footer, Gold, Quiet } from "../parts/footer.tsx";
import { Sprite } from "../parts/sprite.tsx";
import { Stage } from "../parts/stage.tsx";
import { Window } from "../parts/window.tsx";

export interface BattleProps {
  enemies: Enemy[];
  party: Member[];
  bag: Map<number, number>;
  /** The game's monster party: gives the backdrop. */
  scene?: number;
  tables?: Tables;
  menu: ReactNode;
}

export function BattleScreen({ enemies, party, bag, scene, tables, menu }: BattleProps) {
  const [picked, setPicked] = useState<number>();
  const [tipFor, setTipFor] = useState<number>();
  const enemy = enemies.find((e) => e.uid === picked && e.hp !== 0) ?? firstEnemy(enemies, tables);
  const backdrop = tables?.backdrops.get(scene ?? 0);
  const url = usePicture(backdrop, backdrop?.toUpperCase());
  const back = url && (
    <img
      src={url}
      alt=""
      draggable={false}
      className="pixel absolute left-1/2 top-[44%] h-[100%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 scale-[1.12] brightness-90"
    />
  );
  if (!enemy)
    return (
      <Stage back={back}>
        <span />
        <Footer menu={menu}>
          <Quiet>A fight has started. Waiting for the game to say who it is.</Quiet>
        </Footer>
      </Stage>
    );

  const monster = tables?.monsters.get(enemy.id);
  const known = effects(enemy, tables);
  const list = (kind: Effect) => [...(known ?? [])].filter(([, e]) => e === kind).map(([element]) => element);
  const loot = tables && steal(enemy, party, tables);
  const what = tables && advice(enemy, party, bag, tables, enemies);
  const tip = BOSS_TIPS[enemy.id];
  const alive = enemies.filter((e) => e.hp !== 0);
  const showTip = tip && tipFor === enemy.uid;

  return (
    <Stage back={back}>
      <header className="flex items-start justify-between gap-3">
        <Window className="min-w-0">
          <h1 className="font-display text-[22px] leading-tight">{monster?.name ?? "Unknown enemy"}</h1>
        </Window>
        {alive.length > 1 && (
          <button
            type="button"
            className="window min-h-touch shrink-0 px-3 text-[17px]"
            onClick={() => setPicked(alive[(alive.findIndex((e) => e.uid === enemy.uid) + 1) % alive.length]!.uid)}
          >
            Next of {alive.length}
          </button>
        )}
      </header>

      <section className="flex min-h-0 flex-1 items-center gap-2 portrait:flex-col portrait:justify-center">
        <div className="grid h-full min-h-0 flex-1 place-items-center portrait:h-32 portrait:flex-none">
          <div className="relative">
            <span className="absolute inset-x-0 -bottom-2 mx-auto h-5 w-4/5 rounded-[50%] bg-black/60 blur-md" />
            <Sprite
              bundle={monster?.picture?.bundle}
              file={monster?.picture?.file}
              alt={monster?.name}
              className="relative max-h-44 w-auto max-w-full drop-shadow-[0_0_18px_rgb(255_190_110/0.35)] [min-height:112px] portrait:max-h-28"
            />
          </div>
        </div>
        <div className="shade flex w-[46%] flex-col gap-2 portrait:w-full">
          {enemy.hp !== undefined && enemy.maxHp ? (
            <div role="meter" aria-label="HP" aria-valuenow={enemy.hp} aria-valuemin={0} aria-valuemax={enemy.maxHp}>
              <p className="flex items-baseline justify-between text-[17px] text-muted">
                HP
                <span className="text-2xl tabular-nums text-ink">
                  {enemy.hp.toLocaleString("en-US")}
                  <span className="text-[17px] text-muted"> / {enemy.maxHp.toLocaleString("en-US")}</span>
                </span>
              </p>
              <div className="h-3 rounded-full border-2 border-[#e4e8f4] bg-black/70">
                <div
                  className="h-full rounded-full bg-gradient-to-b from-[#fff0b0] to-[#e98b3a]"
                  style={{ width: `${fraction(enemy.hp, enemy.maxHp) * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <p className="text-[17px] text-muted">HP not known</p>
          )}
          <Elements label="Weak to" of={list("weak")} tables={tables} big />
          <Elements label="Absorbs" of={list("absorbs")} tables={tables} />
          <Elements label="No effect" of={list("immune")} tables={tables} />
          {!known && <p className="text-[17px] text-muted">Weaknesses not known</p>}
          {known && !list("weak").length && <p className="text-[17px] text-muted">No weakness</p>}
        </div>
      </section>

      <Footer menu={menu}>
        {showTip ? (
          <p className="text-[18px] leading-tight">{tip}</p>
        ) : (
          <>
            {what?.kind === "steal" && <Gold>{what.who.name ?? "Your thief"}: Steal first.</Gold>}
            {what?.kind === "attack" && (
              <Gold>
                {what.attack.who.name ? `${what.attack.who.name}: ` : ""}
                {what.attack.what}
              </Gold>
            )}
            {what?.kind === "hold" && <Gold>Hold back on this one.</Gold>}
            {what?.kind === "none" && (
              <Quiet>
                {list("weak").length
                  ? "Nobody can use its weakness right now."
                  : known
                    ? "Hit it with what you do best."
                    : "The game has not said more about this enemy."}
              </Quiet>
            )}
            {!what && <Quiet>Names need the game's own files, and those could not be read.</Quiet>}
            {loot && (
              <p className="text-[17px] text-ink">
                {loot.done ? "Already stolen." : [loot.common, loot.rare && loot.rare !== loot.common && `rarely ${loot.rare}`].filter(Boolean).join(", ")}
                {!loot.done && what?.kind !== "steal" && <span className="text-muted"> to steal</span>}
              </p>
            )}
          </>
        )}
        {tip && (
          <button
            type="button"
            className="-mb-1.5 min-h-touch self-start text-[17px] text-muted underline underline-offset-4"
            onClick={() => setTipFor(showTip ? undefined : enemy.uid)}
          >
            {showTip ? "Hide the tip" : "Guide tip (our opinion)"}
          </button>
        )}
      </Footer>
    </Stage>
  );
}

function Elements({ label, of, tables, big }: { label: string; of: number[]; tables?: Tables; big?: boolean }) {
  if (!of.length) return null;
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 ${big ? "text-[22px]" : "text-[17px]"}`}>
      <span className="text-[17px] text-muted">{label}</span>
      {of.map((e) => (
        <span key={e} style={{ color: ELEMENTS[e]!.colour }}>
          {tables?.text.get(ELEMENTS[e]!.key) ?? ELEMENTS[e]!.name}
        </span>
      ))}
    </p>
  );
}
