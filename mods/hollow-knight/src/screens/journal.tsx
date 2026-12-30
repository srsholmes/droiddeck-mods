import { memo, useEffect, useRef, useState } from "react";
import { Pic } from "../art/pictures.tsx";
import { firstShown } from "../logic/journal.ts";
import { Quiet } from "../parts/frame.tsx";
import { Diamond, Fleur } from "../parts/ornaments.tsx";
import type { Journal, Kills } from "../protocol.ts";

type Creature = Journal["list"][number];
/** The one looked at last, for when the tab is opened again. */
let last: string | undefined;

/** The Hunter's Journal: who the player has met, in the game's words. Nothing about who is missing. Not drawn again with every step the player takes: it can be a hundred portraits. */
export const JournalScreen = memo(function JournalScreen({
  journal,
  kills,
  fresh,
}: {
  journal: Journal;
  kills: Kills | undefined;
  fresh: ReadonlySet<string>;
}) {
  const [chosen, choose] = useState<string>();
  // Until the player picks one, the newest: what is new is only known a moment after the screen opened.
  const first = chosen ?? firstShown(journal, fresh, last);
  const at = useRef<HTMLButtonElement>(null);
  useEffect(() => at.current?.scrollIntoView({ block: "nearest" }), [first]);
  if (!journal.has) return <Quiet title="No journal yet" text="Creatures you defeat are written down in it." />;
  const { list } = journal;
  const shown = list.find((c) => c.id === first) ?? list.at(-1);
  if (!shown) return <Quiet title="Nothing written yet" text="Creatures you defeat are written down here." />;
  const left = kills?.load === journal.load ? kills?.left[shown.id] : undefined;
  if (list.length === 1)
    return (
      <div className="flex h-full items-center landscape:flex-row portrait:flex-col">
        <div className="grid flex-[1.4] place-items-center">
          <Portrait creature={shown} size={190} />
        </div>
        <Page creature={shown} left={left} />
      </div>
    );
  return (
    <div className="flex h-full landscape:flex-row portrait:flex-col-reverse">
      <div className="fade-list min-h-0 min-w-0 flex-[1.45] overflow-y-auto px-2 py-3">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(58px,1fr))] justify-items-center gap-y-2">
          {list.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-label={c.name}
              aria-pressed={c.id === shown.id}
              ref={c.id === shown.id ? at : undefined}
              onClick={() => choose((last = c.id))}
              className={`relative grid h-[58px] w-[58px] place-items-center rounded-full ${c.note === undefined ? "" : "shadow-[inset_0_0_0_1px_rgb(var(--accent)/.55)]"} ${c.id === shown.id ? "bg-[radial-gradient(closest-side,rgb(var(--accent)/.7),transparent)]" : ""}`}
            >
              <Portrait creature={c} size={50} />
              {(fresh.has(c.id) || fresh.has(`${c.id}:note`)) && <Diamond className="absolute right-1 top-1" />}
            </button>
          ))}
        </div>
      </div>
      <Page creature={shown} left={left} picture />
    </div>
  );
});

/** Many creatures are nearly black, so each stands in a pool of the area's light. */
function Portrait({ creature, size }: { creature: Creature; size: number }) {
  return (
    <span
      className="grid place-items-center rounded-full bg-[radial-gradient(closest-side,rgb(var(--glow)/.85),transparent)]"
      style={{ width: size, height: size }}
    >
      <Pic name={creature.pic} size={size * 0.9}>
        <span className="font-display text-muted" style={{ fontSize: size * 0.4 }}>
          {creature.name[0]}
        </span>
      </Pic>
    </span>
  );
}

function Page({ creature, left, picture = false }: { creature: Creature; left: number | undefined; picture?: boolean }) {
  return (
    <aside className="flex min-h-0 min-w-0 flex-1 flex-col items-center px-3 pt-2 text-center portrait:flex-[0.9]">
      {picture && (
        <div className="shrink-0">
          <Portrait creature={creature} size={104} />
        </div>
      )}
      <h1 className="font-display text-[22px] font-semibold leading-tight">{creature.name}</h1>
      <div key={creature.id} className="fade-list min-h-0 flex-1 overflow-y-auto pb-4 pt-2 text-[17px] leading-snug">
        <p>{creature.text}</p>
        <Fleur className="mx-auto my-2 w-36" />
        {creature.note ? (
          <>
            <p className="text-muted">Hunter’s note</p>
            <p className="italic">{creature.note}</p>
          </>
        ) : (
          left !== undefined && (
            <>
              <p className="font-display text-[26px] tabular-nums">{left} more</p>
              <p className="text-muted">until the Hunter’s note</p>
            </>
          )
        )}
      </div>
    </aside>
  );
}
