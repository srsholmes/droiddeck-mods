import type { TopicData } from "@mods/kit";
import { usePicture } from "../art/library.ts";
import { slotName, slotOrder } from "../data/slots.ts";
import { progress, sortThoughts, type Thought } from "../logic/thoughts.ts";
import { duration, plain } from "../logic/words.ts";
import type { Trouble } from "../parts/empty.tsx";
import type { protocol } from "../protocol.ts";

interface Props {
  thoughts: TopicData<typeof protocol, "thoughts"> | undefined;
  clothes: TopicData<typeof protocol, "clothes"> | undefined;
  noThoughts: Trouble;
  noClothes: Trouble;
}

/** What changes him: thoughts on the left, what he wears and holds on the right. Upright, one under the other. */
export function EffectsScreen({ thoughts, clothes, noThoughts, noClothes }: Props) {
  const kept = noThoughts ? undefined : thoughts;
  const worn = !noClothes && clothes && [...clothes.list].sort((a, b) => slotOrder(a.slot) - slotOrder(b.slot));
  return (
    <main className="scroll grid grid-cols-2 content-start items-start gap-3 p-3 portrait:grid-cols-1">
      <section>
        <h2 className="label shade mb-2 text-[20px] text-accent">On your mind</h2>
        {!kept && <Note>{noThoughts?.title ?? "Reading the thought cabinet"}</Note>}
        {kept?.list.length === 0 && <Note>Nothing yet.</Note>}
        <ul className="grid gap-2">{kept && sortThoughts(kept.list).map((t) => <ThoughtCard key={t.id} thought={t} />)}</ul>
      </section>
      <section>
        <h2 className="label shade mb-2 text-[20px] text-accent">On your body</h2>
        {!worn && <Note>{noClothes?.title ?? "Going through the clothes"}</Note>}
        {worn && worn.length === 0 && <Note>Nothing at all.</Note>}
        <ul className="grid gap-2">
          {worn &&
            worn.map((c) => (
              <li key={`${c.slot} ${c.id}`} className="canvas">
                <p className="label px-3 pt-2 text-[14px] text-muted">{slotName(c.slot)}</p>
                <h3 className="break-words px-3 text-[16px] last:pb-2 font-bold leading-snug">{c.name}</h3>
                <Lines effects={c.effects} />
              </li>
            ))}
        </ul>
      </section>
    </main>
  );
}

const Note = ({ children }: { children: string }) => <p className="shade text-muted">{children}</p>;

const STATES = { known: "Not in the cabinet", cooking: "Internalising", ready: "Finished", fixed: "Internalised" };

function ThoughtCard({ thought }: { thought: Thought }) {
  const painting = usePicture(`thought:${thought.id}`);
  const done = progress(thought);
  const left = thought.state === "cooking" && thought.left !== undefined ? `${duration(thought.left)} left` : undefined;
  return (
    <li className="canvas">
      <div className={painting ? "painting" : "px-3 pt-2"} style={painting ? { backgroundImage: `url(${painting})` } : undefined}>
        <p className="label relative flex justify-between text-[15px]">
          <span className={thought.state === "ready" ? "text-accent" : painting ? "text-ink" : "text-muted"}>{STATES[thought.state]}</span>
          {left && <span className="number text-[19px]">{left}</span>}
        </p>
        <h3 className="relative break-words text-[17px] font-bold leading-snug">{thought.name}</h3>
      </div>
      {done !== undefined && (
        <div className="bar">
          <div style={{ width: `${done * 100}%` }} />
        </div>
      )}
      <Lines effects={thought.effects} />
    </li>
  );
}

function Lines({ effects }: { effects: string[] | undefined }) {
  if (!effects?.length) return null;
  return (
    <ul className="px-3 pb-2 pt-[2px] text-[15px] leading-snug text-ink/90">
      {effects.map((e, i) => (
        <li key={i} className="break-words">
          {plain(e)}
        </li>
      ))}
    </ul>
  );
}
