import { useMemo } from "react";
import { workbench, type Choice } from "../logic/craft.ts";
import { Frame } from "../parts/frame.tsx";
import { Lettering } from "../parts/lettering.tsx";
import { Slot } from "../parts/slot.tsx";
import type { Item, Recipe } from "../protocol.ts";

export function CraftScreen({ items, recipes }: { items: readonly Item[]; recipes: readonly Recipe[] }) {
  const bench = useMemo(() => workbench(recipes, items), [recipes, items]);
  const close = bench.nearly.length > 0 || bench.later.length > 0;
  return (
    <main className="flex h-full min-h-0 flex-col px-3 pt-1">
      <header className="flex h-[52px] shrink-0 items-center">
        <Lettering text={bench.ready.length ? "Ready now" : "Nothing ready yet"} size={54} colour="#ffd98c" />
      </header>
      {!recipes.length && <p className="plate p-3 text-[17px]">No recipes from the game yet.</p>}
      <div className="flex min-h-0 flex-1 gap-2 portrait:flex-col">
        {bench.ready.length > 0 && (
          <Frame className="min-h-0 min-w-0 flex-[3]" width={14}>
            <ul className="grid h-full auto-rows-min grid-cols-4 gap-y-1 overflow-y-auto pt-1">
              {bench.ready.map(({ recipe }) => (
                <li key={recipe.id} className="flex min-w-0 flex-col items-center text-center">
                  <Slot id={recipe.id} name={recipe.name} image={recipe.image} count={recipe.gives ? `×${recipe.gives}` : undefined} size={54} />
                  <span className="w-full text-[13px] leading-tight">{recipe.name ?? recipe.id}</span>
                  {recipe.new && <span className="text-[13px] font-bold leading-tight text-accent">new here</span>}
                </li>
              ))}
            </ul>
          </Frame>
        )}
        {close && (
          <Frame className={`min-h-0 min-w-0 flex-[2] ${bench.ready.length ? "landscape:-mt-10" : ""}`} width={14}>
            <div className="h-full overflow-y-auto">
              <Shelf title="One thing short" choices={bench.nearly} />
              <Shelf title="Further off" choices={bench.later} />
            </div>
          </Frame>
        )}
      </div>
    </main>
  );
}

function Shelf({ title, choices }: { title: string; choices: readonly Choice[] }) {
  if (!choices.length) return null;
  return (
    <section>
      <Lettering text={title} size={32} />
      <ul>
        {choices.map(({ recipe, missing }) => (
          <li key={recipe.id} className="border-t border-[#6b4a2c]/60 py-1">
            <div className="flex items-center gap-1">
              <Slot id={recipe.id} name={recipe.name} image={recipe.image} size={46} />
              <p className="min-w-0 flex-1 text-[15px] font-bold leading-tight">{recipe.name ?? recipe.id}</p>
              {missing.slice(0, 2).map((m) => (
                <Slot key={m.id} id={m.id} name={m.name} missing count={String(m.short)} size={40} />
              ))}
            </div>
            <p className="text-[13px] leading-tight text-muted">needs {missing.map((m) => `${m.short} ${m.name ?? m.id}`).join(", ")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
