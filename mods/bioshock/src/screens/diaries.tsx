import { type Diary, paragraphs, shelfOf } from "../logic/diaries.ts";
import { useKept } from "../logic/kept.ts";
import { Portrait } from "../parts/art.tsx";
import { MessageScreen } from "./message.tsx";

const KINDS = [
  { kind: "diary", label: "Found" },
  { kind: "radio", label: "Radio" },
] as const;

const first: Partial<Record<Diary["kind"], string>> = {};

/** Everything recorded that was heard so far, to read again: the shelf on one side, the page on the other. */
export function DiariesScreen({ list }: { list: readonly Diary[] }) {
  const [kind, choose] = useKept<Diary["kind"]>("diary.kind", "diary");
  const [tapped, tap] = useKept<string | undefined>("diary.tapped", undefined);
  // the one on the page stays there when another is found in the middle of it
  const [shown] = useKept<Partial<Record<Diary["kind"], string>>>("diary.shown", first);
  if (!list.length) return <MessageScreen title="No diaries yet" text="Audio diaries you find can be read again here." />;
  const shelf = shelfOf(list, kind);
  if (!shelf.some((d) => d.id === shown[kind])) shown[kind] = shelf[0]?.id;
  const open = shelf.find((d) => d.id === tapped) ?? shelf.find((d) => d.id === shown[kind]) ?? shelf[0];
  return (
    <main className="flex h-full gap-1 px-1.5 pb-1 pt-1 portrait:flex-col">
      <div className="flex w-[196px] shrink-0 flex-col gap-1 portrait:h-[178px] portrait:w-full">
        <div className="flex h-[46px] shrink-0">
          {KINDS.map((k) => (
            <button
              key={k.kind}
              type="button"
              aria-pressed={k.kind === kind}
              onClick={() => choose(k.kind)}
              className={`min-w-0 flex-1 font-display text-[21px] leading-none ${k.kind === kind ? "pill-lit" : "pill text-muted"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
        <ul className="scroll min-h-0 flex-1">
          {shelf.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                aria-pressed={d === open}
                onClick={() => tap(d.id)}
                className={`mb-1 flex min-h-[52px] w-full flex-col justify-center px-3 py-1 text-left ${d === open ? "slab-lit" : "slab"}`}
              >
                <b data-clip data-over className="line-clamp-2 text-[18px] font-semibold leading-[20px]">
                  {d.name}
                </b>
                {d.who !== undefined && (
                  <span data-over className={`w-full truncate text-[17px] leading-[20px] ${d === open ? "" : "text-muted"}`}>
                    {d.who}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {open ? (
        <Page key={open.id} diary={open} />
      ) : (
        <p className="flex-1 p-8 text-[20px]">{kind === "radio" ? "No radio calls yet." : "No diaries found yet."}</p>
      )}
    </main>
  );
}

function Page({ diary }: { diary: Diary }) {
  const from = [diary.place, diary.date].filter((s) => s !== undefined).join(", ");
  return (
    <article className="paper min-h-0 min-w-0 flex-1 px-5 py-4">
      <div className="scroll fade-paper h-full pb-5">
        <header className="flex gap-3 pb-2">
          <Portrait name={diary.face} height={84} />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[26px] leading-[28px]">{diary.name}</h1>
            {diary.who !== undefined && <p className="text-[18px] font-semibold leading-[21px]">{diary.who}</p>}
            {from && <p className="text-[17px] leading-[20px]">{from}</p>}
          </div>
        </header>
        {paragraphs(diary.text).map((p, i) => (
          <p key={i} className="pb-2 text-[19px] leading-[25px]">
            {p}
          </p>
        ))}
      </div>
    </article>
  );
}
