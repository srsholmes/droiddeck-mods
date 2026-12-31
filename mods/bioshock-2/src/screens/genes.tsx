import type { TopicData } from "@mods/kit";
import { useKept } from "../logic/kept.ts";
import { nameOf, paragraphs } from "../logic/words.ts";
import { Icon } from "../parts/art.tsx";
import { Frame, Paper } from "../parts/frame.tsx";
import type { protocol } from "../protocol.ts";

type Genes = TopicData<typeof protocol, "genes">;
type Gene = Genes["list"][number];

/** What is worn and what else is owned; what the chosen one does stands on the paper. */
export function GenesScreen({ list, plasmidSlots, tonicSlots }: Genes) {
  const [open, tap] = useKept<string | undefined>("gene", undefined);
  const shown = list.find((g) => g.id === open) ?? list[0];
  const worn = (kind: Gene["kind"]) => list.filter((g) => g.worn && g.kind === kind);
  const others = list.filter((g) => !g.worn);
  const row = (title: string, genes: Gene[], slots = 0) =>
    genes.length + slots > 0 && (
      <>
        <h2 className="title pb-1.5 pt-1 text-[18px] leading-[20px]">{title}</h2>
        <ul className="flex flex-wrap gap-x-2 gap-y-2 pb-3 pt-0.5">
          {genes.map((g) => (
            <li key={g.id}>
              <button type="button" aria-label={nameOf(g)} aria-pressed={g === shown} onClick={() => tap(g.id)} className="block rounded-full">
                <Icon id={g.id} size={48} lit={g === shown} />
              </button>
            </li>
          ))}
          {Array.from({ length: Math.max(0, slots - genes.length) }, (_, i) => (
            <li key={i} data-icon aria-label="Free slot" className="hole h-12 w-12 rounded-full" />
          ))}
        </ul>
      </>
    );
  return (
    <main className="flex h-full gap-1.5 px-1.5 pt-1 portrait:flex-col">
      <Frame className="flex-[1.2]">
        <div className="scroll fade h-full px-7 pb-6 pt-[20px]">
          {row("Plasmids", worn("plasmid"), plasmidSlots)}
          {row("Tonics", worn("tonic"), tonicSlots)}
          {row("In use", worn(undefined))}
          {row("Not in use", others)}
        </div>
      </Frame>
      <Paper key={shown?.id} className="my-1.5 flex-1">
        {shown ? <About gene={shown} /> : <p className="text-[18px] leading-[23px]">No plasmids or tonics yet. What they do will stand here.</p>}
      </Paper>
    </main>
  );
}

function About({ gene }: { gene: Gene }) {
  const text = [...paragraphs(gene.effect), ...paragraphs(gene.text)];
  return (
    <>
      <h1 className="break-words font-display text-[21px] leading-[23px] text-[#5a1d08]">{nameOf(gene)}</h1>
      <p className="pb-1 pt-0.5 text-[16px] leading-[20px] opacity-75">{gene.worn ? "In use" : "Not in use"}</p>
      {(text.length ? text : ["The game says nothing about it."]).map((p) => (
        <p key={p} className="pt-1.5 text-[17px] leading-[22px]">
          {p}
        </p>
      ))}
    </>
  );
}
