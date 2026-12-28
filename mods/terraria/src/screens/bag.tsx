import { useSize } from "@mods/ui";
import { useRef, useState } from "react";
import { useTopic } from "../companion.ts";
import { Empty } from "../parts/frame.tsx";
import { ItemPic, rarityColor, Slot } from "../parts/item.tsx";
import { useLive } from "../parts/live.ts";
import { bagNotes, coins, cornerCount } from "../logic/bag.ts";
import type { Bag } from "../protocol.ts";

const KIND: Record<string, string> = {
  weapon: "Weapon",
  tool: "Tool",
  armor: "Armour",
  accessory: "Accessory",
  heal: "Heals",
  mana: "Mana",
  potion: "Potion",
  ammo: "Ammo",
  block: "Building",
  other: "Material",
};

/** Hotbar, what runs low, and the whole bag as it lies in the game. */
export function BagScreen({ onCraft }: { onCraft: () => void }) {
  const bag = useLive("bag");
  const craft = useLive("craft");
  const status = useTopic("status");
  const [open, setOpen] = useState<number>();
  const ref = useRef<HTMLDivElement>(null);
  const { width: w, height: h } = useSize(ref) ?? { width: 0, height: 0 };
  if (!bag) {
    return status?.parts.bag === "off" ? (
      <Empty title="The bag is switched off" text="This part does not work with this version of the game. Setup says why." />
    ) : (
      <Empty pic="Item_48" title="Looking into your bag" text="One moment." />
    );
  }
  const at = new Map(bag.slots.map((s) => [s.s, s]));
  const chosen = open === undefined ? undefined : at.get(open);
  const wide = w > 460;
  const hot = Math.min(50, Math.floor((w - 9 * 3) / 10));
  const small = wide ? Math.min(Math.floor((w - 94 - 6 - 27) / 10), Math.floor((h - hot - 50 - 12 - 9) / 4)) : hot;
  const cell = (s: number, size: number) => {
    const item = at.get(s);
    const look = [s === bag.selected ? "held" : item?.fav ? "fav" : "", s === open && item ? "lit" : ""].join(" ");
    return (
      <button key={s} type="button" aria-label={item?.n ?? "Empty"} onClick={() => setOpen(s === open || !item ? undefined : s)}>
        <Slot item={item} size={size} count={item && cornerCount(item)} className={look}>
          {s < 10 && <span className="absolute left-1 top-0.5 text-[15px] leading-none text-muted">{(s + 1) % 10}</span>}
        </Slot>
      </button>
    );
  };
  return (
    <div ref={ref} className="flex h-full flex-col gap-1.5">
      {w > 0 && (
        <>
          <div className="flex justify-between">{Array.from({ length: 10 }, (_, s) => cell(s, hot))}</div>
          <div className="flex h-[50px] shrink-0 gap-1.5">
            {chosen ? <Detail slot={chosen} /> : <Notes bag={bag} most={wide ? 3 : 2} />}
            <button type="button" onClick={onCraft} className="panel green flex min-w-[112px] items-center justify-center gap-1.5 px-2.5">
              <ItemPic item={{ id: 36 }} size={28} />
              <span className="text-left text-[17px] leading-tight">
                Craft here
                <br />
                <b className="text-[20px]">{craft?.total ?? "…"}</b>
              </span>
            </button>
          </div>
          <div className={`flex min-h-0 flex-1 gap-1.5 ${wide ? "" : "flex-col"}`}>
            <div className="grid shrink-0 content-start gap-[3px]" style={{ gridTemplateColumns: `repeat(10, ${small}px)` }}>
              {Array.from({ length: 40 }, (_, i) => cell(i + 10, small))}
            </div>
            <Side bag={bag} wide={wide} />
          </div>
        </>
      )}
    </div>
  );
}

function Notes({ bag, most }: { bag: Bag; most: number }) {
  return bagNotes(bag)
    .slice(0, most)
    .map((note, i) => (
      <div key={i} className={`panel ${note.tone === "bad" ? "red" : ""} flex min-w-0 flex-1 items-center gap-2 px-2.5`}>
        {note.item && <ItemPic item={note.item} size={30} />}
        <span className={`text-[17px] leading-tight ${note.tone === "low" ? "text-accent" : ""}`}>{note.text}</span>
      </div>
    ));
}

const Detail = ({ slot }: { slot: Bag["slots"][number] }) => (
  <div className="panel flex min-w-0 flex-1 items-center gap-3 px-3">
    <ItemPic item={slot} size={34} />
    <div className="min-w-0">
      <p className="truncate text-[19px]" style={{ color: rarityColor(slot.r) }}>
        {slot.n}
      </p>
      <p className="truncate text-base text-muted">
        {KIND[slot.k]}
        {slot.gives ? ` ${slot.gives}` : ""}
        {slot.c > 1 && `, ${slot.c}`}
        {slot.ammo && (slot.ammo.c ? `, ${slot.ammo.c} ${slot.ammo.n ?? "ammo"}` : ", no ammo")}
      </p>
    </div>
  </div>
);

/** Coins and the four ammo slots, as beside the bag in the game. */
function Side({ bag, wide }: { bag: Bag; wide: boolean }) {
  const ammo = bag.slots.filter((s) => s.s >= 54);
  return (
    <div className={`panel flex min-w-0 gap-1 px-2 py-1.5 ${wide ? "flex-1 flex-col justify-around" : "items-center justify-around"}`}>
      {coins(bag.coins).map((c) => (
        <p key={c.id} className="flex items-center gap-1.5 text-[17px]">
          <ItemPic item={c} size={18} />
          {c.c}
        </p>
      ))}
      {ammo.slice(0, 3).map((s) => (
        <p key={s.s} className="flex items-center gap-1.5 text-[17px]">
          <ItemPic item={s} size={24} />
          {s.c}
        </p>
      ))}
      {ammo.length === 0 && <p className="text-[15px] text-muted">No ammo slots used</p>}
    </div>
  );
}
