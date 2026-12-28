import { useState } from "react";
import { useTopic } from "../companion.ts";
import { ROOM_RULES } from "../data/words.ts";
import { Empty } from "../parts/frame.tsx";
import { useLive } from "../parts/live.ts";
import { bossList, nextBoss, readiness, type BossView, type Check } from "../logic/next.ts";
import { Pic, usePicture } from "../art/pictures.tsx";
import type { Me, Town, World } from "../protocol.ts";
import { useSettings } from "../settings.ts";
import { fraction } from "@mods/ui";

/** Only with hints. The boss to get ready for, which are done, and who needs a room. */
export function NextScreen({ me, world }: { me: Me | undefined; world: World | undefined }) {
  const bosses = useLive("bosses");
  const town = useLive("town");
  const bag = useLive("bag");
  const status = useTopic("status");
  const settings = useSettings();
  const [picked, pick] = useState<string>();
  const [rooms, setRooms] = useState(false);
  if (status?.multiplayer)
    return (
      <Empty pic="NPC_Head_1" title="Playing with others" text="Bosses and townsfolk belong to the whole server, so they are only shown in single player." />
    );
  if (!bosses) {
    return status?.parts.bosses === "off" ? (
      <Empty title="Bosses are switched off" text="This part does not work with this version of the game. Setup says why." />
    ) : (
      <Empty title="Looking at your world" text="One moment." />
    );
  }
  const list = bossList(bosses, settings.ahead);
  const next = nextBoss(list, world?.hard ?? false);
  const shown = list.find((b) => b.boss.id === picked) ?? next;
  return (
    <div className="-m-1 flex h-[calc(100%+8px)] flex-col gap-1.5 overflow-y-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {rooms ? (
        <Rooms town={town} ahead={settings.ahead} />
      ) : shown ? (
        <BossCard view={shown} isNext={shown === next} checks={readiness(shown.boss, me, bag)} />
      ) : (
        <section className="panel gold flex flex-1 items-center justify-center gap-5 p-4">
          <Pic name="NPC_Head_Boss_8" size={84} />
          <div>
            <h1 className="font-display text-[26px]">Every boss is beaten</h1>
            <p className="text-[18px]">Nothing left to prepare for. Well done.</p>
          </div>
        </section>
      )}
      <Row list={list} hard={world?.hard ?? false} shown={rooms ? undefined : shown?.boss.id} onPick={(id) => (setRooms(false), pick(id))} />
      <TownRow town={town} open={rooms} onClick={() => setRooms((r) => !r)} off={status?.parts.town === "off"} />
    </div>
  );
}

function BossCard({ view, isNext, checks }: { view: BossView; isNext: boolean; checks: Check[] }) {
  const { boss, known, state } = view;
  const scene = usePicture(known ? `MapBG${boss.scene}` : undefined);
  const ready = checks.length > 0 && checks.every((c) => c.ok);
  return (
    <section className="panel flex min-h-[156px] flex-1 gap-3 p-2">
      <div
        className="grid w-[116px] shrink-0 place-items-center self-stretch rounded bg-cover bg-center shadow-[inset_0_0_0_2px_rgb(var(--edge)/0.7),inset_0_0_26px_6px_rgb(4_5_20/0.8)] [image-rendering:pixelated]"
        style={{ backgroundImage: scene ? `url("${scene.url}")` : "radial-gradient(circle at 50% 45%, #7f4a9c, #251a4e 75%)" }}
      >
        <Pic name={known ? `NPC_Head_Boss_${boss.head}` : undefined} size={92} style={{ filter: "drop-shadow(0 4px 6px rgb(0 0 0 / .7))" }}>
          <span className="font-display text-[56px]">{known ? boss.name[0] : "?"}</span>
        </Pic>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <h1 className="min-w-0 flex-1 font-display text-[22px] leading-tight">{known ? boss.name : "Not met yet"}</h1>
          <span className="shrink-0 text-base text-accent">{state === "beaten" ? "Beaten" : isNext ? (ready ? "Ready" : "Next boss") : "Later"}</span>
        </div>
        <div className="mt-0.5 grid grid-cols-2 gap-x-3 gap-y-0.5">
          {checks.map((c) => (
            <Meter key={c.label} check={c} />
          ))}
        </div>
        {known ? (
          <p className="mt-1 text-[15px] leading-tight text-muted">
            <span className="text-ink">{boss.call}.</span> {boss.tips[0]}. <span className="hidden [@media(min-height:440px)]:inline">{boss.tips[1]}.</span>
          </p>
        ) : (
          <p className="mt-1.5 text-[15px] leading-tight text-muted">Suggested numbers, our opinion. Its name stays hidden: Setup can change that.</p>
        )}
      </div>
    </section>
  );
}

function Meter({ check }: { check: Check }) {
  return (
    <div role="meter" aria-label={check.label} aria-valuenow={check.have} aria-valuemin={0} aria-valuemax={check.want}>
      <p className="flex items-baseline justify-between text-[15px]">
        <span className="text-muted">{check.label}</span>
        <span className="whitespace-nowrap">
          <b className={`text-[19px] ${check.ok ? "text-[#9dff8f]" : "text-ink"}`}>{check.have}</b> {check.ok ? "✓" : `/ ${check.want}`}
        </span>
      </p>
      <div className="h-2.5 rounded-sm bg-[rgb(12_13_40/0.8)] p-0.5 shadow-[0_0_0_1.5px_#0b0c1e]">
        <div
          className="h-full rounded-sm"
          style={{
            width: `${fraction(check.have, check.want) * 100}%`,
            background: check.ok ? "linear-gradient(#a4f28e, #3f9c48)" : "linear-gradient(#ffd87a, #d07a2a)",
          }}
        />
      </div>
    </div>
  );
}

/** Every boss of this part of the game; the hard ones appear when the world turns hard. */
function Row({ list, hard, shown, onPick }: { list: BossView[]; hard: boolean; shown: string | undefined; onPick: (id: string) => void }) {
  const seen = list.filter((b) => hard === (b.boss.hard ?? false) || (b.boss.hard && b.known));
  const beaten = list.filter((b) => b.state === "beaten").length;
  return (
    <section className="panel flex min-h-[50px] shrink-0 items-center gap-2 px-2.5">
      <p className="w-[62px] shrink-0 text-[15px] leading-tight">
        <b className="text-[19px] text-accent">{beaten}</b>
        <br />
        beaten
      </p>
      <div className="flex min-w-0 flex-1 justify-between overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {seen.map(({ boss, state, known }) => (
          <button
            key={boss.id}
            type="button"
            aria-label={known ? `${boss.name}${state === "beaten" ? ", beaten" : ""}` : "Not met yet"}
            onClick={() => onPick(boss.id)}
            className={`relative grid h-11 min-w-touch shrink-0 place-items-center rounded ${boss.id === shown ? "bg-[rgb(255_214_92/0.35)] shadow-[inset_0_0_0_2px_#ffd65c]" : ""}`}
          >
            <Pic name={known ? `NPC_Head_Boss_${boss.head}` : undefined} size={32}>
              <span className={known ? "text-[19px]" : "text-[22px] text-muted opacity-60"}>{known ? boss.name[0] : "?"}</span>
            </Pic>
            {state === "beaten" && <span className="absolute -bottom-0.5 right-0 text-[17px] leading-none text-[#9dff8f]">✓</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

function TownRow({ town, open, onClick, off }: { town: Town | undefined; open: boolean; onClick: () => void; off: boolean }) {
  const homeless = town?.people.filter((p) => p.homeless) ?? [];
  const waiting = town?.waiting.length ?? 0;
  let title = "Everyone has a room";
  if (off) title = "Townsfolk are switched off";
  else if (!town) title = "Looking at your town";
  else if (homeless.length) title = homeless.length === 1 ? `${homeless[0]!.name} has no room` : `${homeless.length} people have no room`;
  else if (waiting) title = `${waiting} more would move in`;
  else if (!town.people.length) title = "Nobody lives here yet";
  const heads = homeless.length ? homeless : (town?.people ?? []);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={`panel ${open ? "gold" : ""} flex min-h-[50px] shrink-0 items-center gap-3 px-3 text-left`}
    >
      <span className="flex">
        {heads.slice(0, 4).map((p) => (
          <Pic key={p.type} name={`NPC_Head_${p.head}`} size={34}>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-ground/60">{p.name[0]}</span>
          </Pic>
        ))}
      </span>
      <span className="flex-1">
        <b className="block text-[18px] leading-tight">{title}</b>
        <span className={`text-[15px] ${open ? "" : "text-accent"}`}>
          {homeless.length && waiting ? `and ${waiting} more would move in` : open ? "Tap to close" : "What makes a room?"}
        </span>
      </span>
      <Pic name="Item_25" size={38} />
    </button>
  );
}

function Rooms({ town, ahead }: { town: Town | undefined; ahead: boolean }) {
  return (
    <section className="panel flex-1 p-3">
      <h1 className="font-display text-[20px] text-accent">A room somebody would live in</h1>
      <ul className="mt-1 text-[17px]">
        {ROOM_RULES.map((rule) => (
          <li key={rule} className="flex gap-2">
            <span className="text-accent">•</span>
            {rule}
          </li>
        ))}
      </ul>
      {ahead && town && town.waiting.length > 0 && <p className="mt-1.5 text-base text-muted">Would come: {town.waiting.map((p) => p.role).join(", ")}</p>}
    </section>
  );
}
