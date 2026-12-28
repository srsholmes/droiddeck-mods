import type { LinkState, TopicData } from "@mods/kit";
import { Painting, useArt } from "../parts/art.tsx";
import { Bar, Panel } from "../parts/bar.tsx";
import type { protocol } from "../protocol.ts";

type Data<K extends "steps" | "art" | "hello"> = TopicData<typeof protocol, K> | undefined;

const STEPS = [
  ["attached", "Game found and opened"],
  ["build", "Game version recognised"],
  ["save", "Party and save read"],
  ["map", "Area map read"],
  ["battle", "Battle read"],
] as const;
const MARK = { waiting: ["…", "Not yet", "text-muted"], ok: ["✓", "Works", "text-[#8df0b8]"], failed: ["!", "Failed", "text-danger"] } as const;

/** How far the first test got, in the order it happens. The same lines are in FFXDS/FFXDS.log. */
export function LinkScreen({ link, steps, art, hello }: { link: LinkState; steps: Data<"steps">; art: Data<"art">; hello: Data<"hello"> }) {
  const { failed, loaded } = useArt();
  const pictures = failed.length ? "failed" : loaded ? "ok" : art?.state === "failed" ? "failed" : "waiting";
  const connected = link === "connected" ? "ok" : link === "stale" ? "failed" : "waiting";
  const rows = [
    ["The game sends to this screen", connected] as const,
    ...STEPS.map(([key, words]) => [words, steps?.[key] ?? "waiting"] as const),
    ["The game’s pictures", pictures] as const,
  ];
  return (
    <main className="absolute inset-0 flex flex-col gap-2 p-2">
      <Painting place="farplane" shade="#070d2499" />
      <Bar look="dark" dark={300} className="h-[46px] shrink-0">
        <h1 className="say px-3 text-[26px]">Link check</h1>
      </Bar>
      <Panel n={5} className="scroll min-h-0 flex-1 px-3 py-1">
        <ul>
          {rows.map(([words, state]) => {
            const [mark, say, colour] = MARK[state];
            return (
              <li key={words} className="say flex min-h-[37px] items-center gap-3 border-b border-white/10">
                <span className={`w-5 text-center font-[system-ui] font-bold ${colour}`}>{mark}</span>
                <span className="flex-1">{words}</span>
                <span className={`text-[17px] ${colour}`}>
                  {art?.state === "copying" && state === "waiting" && words.includes("pictures") ? "Copying" : say}
                </span>
              </li>
            );
          })}
        </ul>
        {steps?.note && <p className="say pt-2 text-[17px] leading-[21px] text-danger">Why: {steps.note}.</p>}
      </Panel>
      <p className="say relative px-1 text-[16px] leading-[20px] text-muted">
        {steps?.calls === undefined
          ? "Nothing is written to the game, it is only read."
          : `${steps.calls} reads and ${steps.kb ?? 0} KB a second, slowest ${steps.slowest ?? 0} ms.`}
        <br />
        Log: FFXDS/FFXDS.log{hello && ` · version ${hello.exporter}`}
      </p>
    </main>
  );
}
