import { useTopic } from "../companion.ts";
import { useLive } from "../parts/live.ts";
import { Empty } from "../parts/frame.tsx";
import { rarityColor, Slot } from "../parts/item.tsx";
import { groupCraft } from "../logic/craft.ts";
import type { Makeable } from "../protocol.ts";
import { useSettings } from "../settings.ts";

/** Everything that can be made at this very place. To look at; the crafting itself happens in the game. */
export function CraftScreen({ onBack }: { onBack: () => void }) {
  const craft = useLive("craft");
  const bag = useLive("bag");
  const status = useTopic("status");
  const { hints } = useSettings();
  const off = status?.parts.craft === "off";
  return (
    <div className="flex h-full flex-col gap-1.5">
      <div className="flex h-11 shrink-0 items-center gap-3">
        <button type="button" aria-label="Back to the bag" onClick={onBack} className="panel grid h-11 w-14 place-items-center">
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-white stroke-[3.5]" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 12H5M11 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 className="font-display text-[22px]">Craft here{craft ? `: ${craft.total}` : ""}</h1>
      </div>
      <div className="min-h-0 flex-1">
        {off ? (
          <Empty title="Crafting is switched off" text="This part does not work with this version of the game. Setup says why." />
        ) : !craft ? (
          <Empty pic="Item_36" title="Looking around" text="Counting what is in reach." />
        ) : craft.items.length === 0 ? (
          <Empty pic="Item_36" title="Nothing to craft here" text="Stand by a work bench, a furnace or an anvil, or gather more." />
        ) : (
          <div className="list h-full px-0.5 pb-4 pt-1">
            {groupCraft(craft.items, hints ? bag?.best : undefined).map((group) => (
              <section key={group.title}>
                <h2 className="mb-1.5 mt-1 text-[17px] text-accent">{group.title}</h2>
                <div className="mb-2 grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2">
                  {group.items.map(({ item, why }) => (
                    <Card key={item.id} item={item} why={why} />
                  ))}
                </div>
              </section>
            ))}
            {craft.total > craft.items.length && (
              <p className="py-2 text-center text-muted">and {craft.total - craft.items.length} more in the game’s own list</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Card({ item, why }: { item: Makeable; why: string | undefined }) {
  return (
    <article className="panel flex min-w-0 items-center gap-2.5 p-2">
      <Slot item={item} size={50} count={item.c > 1 ? item.c : undefined} className={why ? "held" : ""} />
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[17px]" style={{ color: rarityColor(item.r) }}>
          {item.n}
        </h3>
        {why && <p className="text-base text-accent">{why}</p>}
        <div className="mt-1 flex items-center gap-1">
          {item.needs.slice(0, 4).map((need) => (
            <Slot key={need.id} item={need} size={30} count={need.c} />
          ))}
          <span className="ml-auto text-[15px] text-muted">{item.times > 1 && `${item.times} times`}</span>
        </div>
      </div>
    </article>
  );
}
