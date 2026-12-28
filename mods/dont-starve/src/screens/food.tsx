import { useMemo } from "react";
import { howLong } from "../logic/clock.ts";
import { cookingKey, whatToCook, type Meal } from "../logic/crockpot.ts";
import { daysOfFood, freshness, spoilingFirst } from "../logic/food.ts";
import { Frame } from "../parts/frame.tsx";
import { Lettering } from "../parts/lettering.tsx";
import { Slot } from "../parts/slot.tsx";
import type { DishInfo, Fetchable, Item } from "../protocol.ts";

interface Props {
  items: readonly Item[];
  dishes: readonly DishInfo[];
  fetch: readonly Fetchable[];
  hungerPerDay: number | undefined;
  dlc: boolean;
}

export function FoodScreen({ items, dishes, fetch, hungerPerDay, dlc }: Props) {
  const days = daysOfFood(items, hungerPerDay);
  const spoiling = spoilingFirst(items);
  // Trying every four things takes a while, and the bag comes anew each second: only again when it matters.
  const key = cookingKey(items);
  const cooking = useMemo(() => whatToCook(items, dishes, fetch), [key, dishes, fetch]);
  const shown = days === undefined ? undefined : days < 10 ? days.toFixed(1).replace(/\.0$/, "") : String(Math.round(days));
  return (
    <main className="flex h-full min-h-0 flex-col gap-1 px-3 pt-2">
      <header className="flex items-end gap-2">
        {shown === undefined ? (
          <Lettering text="Your food" size={56} colour="#ffd98c" />
        ) : days === 0 ? (
          <Lettering text="No food on you" size={56} colour="#ff9273" />
        ) : (
          <>
            <Lettering text={`${shown} ${shown === "1" ? "day" : "days"}`} size={50} className="whitespace-nowrap" colour={days! < 1 ? "#ff9273" : "#ffd98c"} />
            <Lettering className="whitespace-nowrap" text="of food on you" size={33} />
          </>
        )}
        {spoiling.length > 0 && (
          <span className="inked mb-2 ml-auto text-right text-[14px] leading-tight portrait:hidden text-muted">in the order it rots</span>
        )}
      </header>
      {spoiling.length > 0 && (
        <ul className="plate flex shrink-0 gap-2 overflow-x-auto px-1 pb-1 pt-[6px]">
          {spoiling.map((i) => (
            <li key={i.id} className="flex w-[82px] shrink-0 flex-col items-center text-center">
              <Slot id={i.id} name={i.name} image={i.image} fresh={i.fresh} count={i.n > 1 ? String(i.n) : undefined} size={50} />
              <span
                className={`inked text-[15px] font-bold leading-tight ${i.fresh !== undefined && freshness(i.fresh) === "spoiled" ? "text-[#ff9b7a]" : ""}`}
              >
                {howLong(i.rots!)}
              </span>
              <span className="inked w-full truncate text-[13px] leading-tight text-muted">{i.name ?? i.id}</span>
            </li>
          ))}
        </ul>
      )}
      <Frame className="min-h-0 flex-1" width={14}>
        <div className="h-full overflow-y-auto px-1">
          <h2 className="flex items-baseline justify-between">
            <Lettering text="Best in the crock pot" size={29} className="-mb-1" />
            <span className="text-[13px] text-muted">our order</span>
          </h2>
          {dlc && (
            <p className="text-[14px] leading-tight text-accent">
              An expansion is on. Only the base game's dishes are known here, so the pot may surprise you.
            </p>
          )}
          {cooking.now.slice(0, 4).map((meal) => (
            <MealRow key={meal.dish.id} meal={meal} />
          ))}
          {cooking.oneMore.slice(0, 2).map((meal) => (
            <MealRow key={meal.dish.id} meal={meal} />
          ))}
          {!cooking.now.length && !cooking.oneMore.length && (
            <p className="py-2 text-[17px]">Nothing yet. A pot takes four things: one meat and three berries make Meatballs.</p>
          )}
        </div>
      </Frame>
    </main>
  );
}

function MealRow({ meal: { dish, parts, fetch } }: { meal: Meal }) {
  const gain = (label: string, value: number | undefined) => (value ? `${value > 0 ? "+" : ""}${value} ${label}` : "");
  return (
    <div className="flex items-center gap-2 border-t border-[#6b4a2c]/60 py-[2px]">
      <Slot id={dish.id} name={dish.name} size={46} />
      <div className="min-w-0 flex-1">
        <Lettering text={dish.name ?? dish.id} size={29} colour="#ffd98c" className="-my-1" />
        <p className="text-[14px] leading-tight text-muted">
          {[gain("hunger", dish.hunger), gain("health", dish.health), gain("sanity", dish.sanity)].filter(Boolean).join(", ")}
        </p>
        {fetch && <p className="text-[14px] font-bold leading-tight text-[#ff9b7a]">Find 1 {fetch.name ?? fetch.id}</p>}
      </div>
      <div className="flex shrink-0">
        {parts.map(({ item, n }) => (
          <Slot key={item.id} id={item.id} name={item.name} image={item.image} count={String(n)} size={40} />
        ))}
        {fetch && <Slot id={fetch.id} name={fetch.name} missing count="1" size={40} />}
      </div>
    </div>
  );
}
