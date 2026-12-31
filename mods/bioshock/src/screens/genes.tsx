import type { TopicData } from "@mods/kit";
import { useKept } from "../logic/kept.ts";
import { Icon, usePicture } from "../parts/art.tsx";
import type { protocol } from "../protocol.ts";
import { MessageScreen } from "./message.tsx";

type Track = TopicData<typeof protocol, "genes">["tracks"][number];
/** The game's sign for each kind. */
const SIGNS: Record<Track["kind"], { label: string; picture: string }> = {
  plasmid: { label: "Plasmids", picture: "Asset_ActiveLit" },
  physical: { label: "Physical", picture: "Asset_PhysicalLit" },
  engineering: { label: "Engineering", picture: "Asset_EngineeringLit" },
  combat: { label: "Combat", picture: "Asset_WeaponsLit" },
};

/** Plasmids and tonics: what is worn sits in its slots, what else is owned lies beside them. A tap says what one does. */
export function GenesScreen({ tracks }: { tracks: readonly Track[] }) {
  const [tapped, tap] = useKept<string | undefined>("gene", undefined);
  const all = tracks.flatMap((t) => [...t.worn, ...t.spare]);
  if (!all.length) return <MessageScreen title="No plasmids yet" text="Plasmids and tonics show here once you have some." />;
  const open = all.find((g) => g.id === tapped) ?? all[0]!;
  const worn = tracks.some((t) => t.worn.includes(open));
  return (
    <main className="flex h-full flex-col gap-1 px-2 pb-1 pt-1">
      <ul className="scroll grid min-h-0 flex-1 auto-rows-[minmax(min-content,1fr)] grid-cols-1 gap-1">
        {tracks.map((t) => (
          <li key={t.kind} className="slab flex min-w-0 items-center gap-2 pl-1.5">
            <Sign kind={t.kind} />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1 pl-1">
              {t.worn.map((g, i) => (
                <Gene key={`${g.id}${i}`} gene={g} open={g === open} onTap={tap} />
              ))}
              {Array.from({ length: Math.max(0, t.slots - t.worn.length) }, (_, i) => (
                <span key={i} aria-label="Free slot" className="hole mx-[3px] h-[40px] w-[40px] shrink-0" />
              ))}
              {t.spare.length > 0 && <span className="mx-1 h-[34px] shrink-0 border-l-2 border-brass/60" />}
              {t.spare.map((g, i) => (
                <Gene key={`${g.id}${i}`} gene={g} open={g === open} onTap={tap} spare />
              ))}
            </div>
          </li>
        ))}
      </ul>
      <section className="slip flex h-[92px] portrait:h-[108px] shrink-0 flex-col px-5 py-2">
        <h1 className="flex items-baseline justify-between gap-3 text-[20px] font-semibold leading-[23px]">
          <span data-over className="min-w-0 truncate">
            {open.name}
          </span>
          <span className="shrink-0 text-[17px] font-medium">{worn ? "in use" : "not in use"}</span>
        </h1>
        <p key={open.id} className="scroll min-h-0 flex-1 text-[18px] leading-[22px]">
          {open.text ?? "The game has no words about it yet."}
        </p>
      </section>
    </main>
  );
}

function Gene({ gene, open, spare, onTap }: { gene: Track["worn"][number]; open: boolean; spare?: boolean; onTap: (id: string) => void }) {
  return (
    <button
      type="button"
      aria-label={gene.name}
      aria-pressed={open}
      onClick={() => onTap(gene.id)}
      className="flex h-[46px] w-[48px] shrink-0 items-center justify-center"
    >
      <Icon name={gene.id} label={gene.name} size={spare ? 32 : 38} className={`rounded-full ${open ? "gene-open" : spare ? "opacity-70" : ""}`} />
    </button>
  );
}

function Sign({ kind }: { kind: Track["kind"] }) {
  const { label, picture } = SIGNS[kind];
  const src = usePicture(picture);
  return (
    <span aria-label={label} className="flex w-[112px] shrink-0 items-center justify-center portrait:w-[92px]">
      {src ? <img data-icon src={src} alt="" draggable={false} className="h-auto w-full" /> : <b className="text-[17px]">{label}</b>}
    </span>
  );
}
