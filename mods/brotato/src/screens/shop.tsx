import { useSize } from "@mods/ui";
import { useRef, useState } from "react";
import { type Offer, type Offers, purse, type Run, title, tooDear } from "../logic/offer.ts";
import { OfferCard } from "../parts/card.tsx";
import { Message } from "../parts/message.tsx";
import { OneScreen } from "./one.tsx";

/** What can be taken now, side by side: the shop, a level-up or a crate. */
export function ShopScreen({ offers, run }: { offers: Offers; run: Run }) {
  const box = useRef<HTMLElement>(null);
  const size = useSize(box);
  const [open, setOpen] = useState<string>();
  const money = purse(offers, run);
  const numbered = offers.kind === "level";
  const named = (offer: Offer, i: number) => `${offers.kind} ${offers.level ?? ""} ${i} ${title(offer, true)}`;

  const chosen = offers.list.flatMap((slot, i) => ("gone" in slot || (offers.kind !== "crate" && named(slot, i) !== open) ? [] : [slot]))[0];
  // Bought or rerolled: the same thing coming back later must not open by itself.
  if (open !== undefined && !chosen) setOpen(undefined);
  if (offers.kind === "none")
    return <Message title="Nothing to choose yet" text="Level-ups, crates and the shop show up here, with what each choice does to your stats." />;
  if (chosen)
    return (
      <OneScreen
        offer={chosen}
        dear={tooDear(chosen, money)}
        paysHp={offers.paysHp}
        numbered={numbered}
        onBack={offers.kind === "crate" ? undefined : () => setOpen(undefined)}
      />
    );
  if (offers.list.every((slot) => "gone" in slot))
    return (
      <Message
        title={offers.kind === "shop" ? "Everything is sold" : "Nothing to choose yet"}
        text={
          offers.kind !== "shop" || offers.reroll === undefined ? "" : offers.reroll === 0 ? "The next reroll is free." : `A reroll costs ${offers.reroll}.`
        }
      />
    );
  const upright = size !== undefined && size.width < size.height;
  const height = size ? (size.height - 18) / (upright ? Math.ceil(offers.list.length / 2) : 1) : 283;
  // Without the picture, the name, the remark and the price.
  const room = Math.max(2, Math.floor((height - (upright ? 128 : 168)) / 22));
  return (
    <main
      ref={box}
      className="grid h-full auto-cols-fr grid-flow-col gap-2 px-2.5 pb-2.5 pt-2 portrait:auto-rows-fr portrait:grid-flow-row portrait:grid-cols-2"
    >
      {offers.list.map((slot, i) =>
        "gone" in slot ? (
          <div key={i} className="gone grid place-items-center text-[16px] text-muted">
            Sold
          </div>
        ) : (
          <OfferCard
            key={i}
            offer={slot}
            room={room}
            dear={tooDear(slot, money)}
            paysHp={offers.paysHp}
            numbered={numbered}
            onOpen={() => setOpen(named(slot, i))}
          />
        ),
      )}
    </main>
  );
}
