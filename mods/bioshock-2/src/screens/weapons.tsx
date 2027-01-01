import type { TopicData } from "@mods/kit";
import { useState } from "react";
import { chosen, inOrder, inside, kindsOf, rounds } from "../logic/arms.ts";
import { line, nameOf, paragraphs } from "../logic/words.ts";
import { Icon } from "../parts/art.tsx";
import { Frame } from "../parts/frame.tsx";
import type { protocol } from "../protocol.ts";
import { useSettings } from "../settings.ts";

type Weapons = TopicData<typeof protocol, "weapons">;
type Weapon = Weapons["list"][number];

/** The weapon in the hand large, with all its ammunition; the others beside it. */
export function WeaponsScreen({ list, held, known }: Weapons & { known: readonly string[] }) {
  const all = inOrder(list);
  // a tap shows another weapon until the player takes another one in the hand
  const [tapped, tap] = useState<{ id: string; held: string | undefined }>();
  if (tapped && tapped.held !== held) tap(undefined);
  const shown = all.find((w) => w.id === tapped?.id) ?? all.find((w) => w.id === held) ?? all[0];
  if (!shown) return <Empty />;
  const others = all.filter((w) => w !== shown);
  const few = others.length < 4; // then there is room for their names
  return (
    <main className="flex h-full gap-1.5 px-1.5 pt-1 portrait:flex-col">
      <Frame className="flex-[1.3]">
        <Large key={shown.id} weapon={shown} inHand={shown.id === held} known={known} />
      </Frame>
      {others.length > 0 && (
        <ul
          className={`scroll grid flex-1 content-start gap-1.5 py-1.5 ${few ? "auto-rows-[minmax(88px,auto)] grid-cols-1" : "auto-rows-[minmax(56px,1fr)] grid-cols-2 portrait:grid-cols-4"}`}
        >
          {others.map((w) => (
            <li key={w.id} className="contents">
              <button
                type="button"
                onClick={() => tap({ id: w.id, held })}
                aria-label={nameOf(w)}
                className={`well flex items-center gap-2 ${few ? "px-3 py-2" : "max-h-[110px] justify-center px-1"}`}
              >
                <Icon id={w.id} size={few ? 60 : 48} lit={w.id === held} />
                {few && <span className="title min-w-0 flex-1 break-words text-left text-[17px] leading-[19px]">{nameOf(w)}</span>}
                {rounds(w) !== undefined && <b className={`text-[20px] ${rounds(w) ? "" : "text-danger"}`}>{rounds(w)}</b>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

const Empty = () => (
  <main className="h-full px-1.5 pt-1">
    <Frame className="flex h-full items-center justify-center">
      <p className="title px-8 text-center text-[24px] leading-[28px]">No weapons right now</p>
    </Frame>
  </main>
);

function Large({ weapon, inHand, known }: { weapon: Weapon; inHand: boolean; known: readonly string[] }) {
  const { hints } = useSettings();
  const [open, toggle] = useState<string>();
  const { ammo, unseen } = kindsOf(weapon, known);
  const loaded = inside(weapon);
  return (
    <div className="scroll fade h-full px-5 pb-6 pt-7">
      <header className="flex items-center gap-4 pb-3 pl-2">
        <Icon id={weapon.id} size={66} lit={inHand} />
        <div className="min-w-0">
          <h1 className="title break-words text-[21px] leading-[23px]">{nameOf(weapon)}</h1>
          <p className="text-[17px] leading-[22px]">
            {loaded !== undefined ? `${loaded} loaded` : inHand ? "In your hand" : ammo.length ? "" : "Needs no ammunition"}
          </p>
        </div>
      </header>
      <ul>
        {ammo.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              aria-label={nameOf(a)}
              onClick={() => toggle(open === a.id ? undefined : a.id)}
              className={`flex min-h-[46px] w-full items-center gap-2.5 rounded-full py-0.5 pl-1 pr-3 text-left ${chosen(weapon, a) ? "chosen" : ""}`}
            >
              <Icon id={a.id} size={40} dim={!a.n} />
              <span className="min-w-0 flex-1 break-words text-[17px] leading-[19px]">{nameOf(a)}</span>
              <b className={`text-[24px] ${a.n ? "" : "text-danger"}`}>{a.n}</b>
            </button>
            {open === a.id && <p className="px-2 py-1 text-[16px] leading-[20px]">{line(a.text) || "The game says nothing about it."}</p>}
          </li>
        ))}
      </ul>
      {hints && unseen > 0 && <p className="px-2 pt-1 text-[16px] text-muted">{unseen === 1 ? "1 kind" : `${unseen} kinds`} not found yet</p>}
      {weapon.upgrades.map((u) => (
        <p key={u.name} className="px-2 pt-2 text-[16px] leading-[20px]">
          <b className="text-accent">{line(u.name)}</b> {paragraphs(u.text).join(" ")}
        </p>
      ))}
    </div>
  );
}
