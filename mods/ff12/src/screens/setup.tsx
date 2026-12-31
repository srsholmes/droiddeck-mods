import { useLink, useTopic } from "../companion.ts";
import { useArtFailure, useLibrary, useMapFailures } from "../parts/art.tsx";
import { change, useSettings } from "../settings.ts";

const STEPS = [
  ["attached", "Game found and opened"],
  ["build", "Game version recognised"],
  ["save", "Party and save read"],
  ["position", "Your place on the map"],
  ["explored", "Explored ground read"],
] as const;
const MARK = {
  waiting: ["…", "Not yet", "text-muted"],
  ok: ["✓", "Works", "text-good"],
  failed: ["!", "Failed", "text-danger"],
} as const;

/** The connection, in the order it comes about, and the one switch. The same lines are in FF12DS.log. */
export function SetupScreen() {
  const link = useLink();
  const [steps, art, hello] = [useTopic("steps"), useTopic("art"), useTopic("hello")];
  const library = useLibrary();
  const failure = useArtFailure();
  const maps = useMapFailures();
  const { hints } = useSettings();
  const broken = failure || art?.state === "failed" || library?.problems.length || maps.length;
  const files = broken ? "failed" : library ? "ok" : "waiting";
  const rows = [
    ["The game sends to this screen", link === "connected" ? "ok" : link === "stale" ? "failed" : "waiting"] as const,
    ...STEPS.map(([key, words]) => [words, steps?.[key] ?? "waiting"] as const),
    ["Maps, names and texts", files] as const,
  ];
  const why = [
    ...(steps?.note ? [`${steps.note}.`] : []),
    ...(failure && !library ? [`Maps, names and texts: ${failure}.`] : []),
    ...(art?.state === "failed" && !steps?.note ? ["The game’s files could not all be copied. The log says why."] : []),
    ...maps.map((m) => `${m.what}.bin: ${m.why}.`),
    ...(library?.problems.map((p) => `${p.what}: ${p.why}.`) ?? []),
  ];
  return (
    <main className="absolute inset-0 flex flex-col gap-2.5 p-2.5">
      <button
        type="button"
        aria-label="Hints"
        aria-pressed={hints}
        onClick={() => change({ hints: !hints })}
        className="plate press flex items-center gap-3 px-3.5 py-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="title struck block text-[21px] leading-[25px]">Hints</span>
          <span className="soft block text-[17px] leading-[20px]">Unexplored ground, your target’s numbers and weakness, names of locked licences.</span>
        </span>
        <span className={`plate min-w-[62px] py-2.5 text-center ${hints ? "plate-lit" : "text-muted"}`}>{hints ? "On" : "Off"}</span>
      </button>
      <section className="plate scroll min-h-0 flex-1">
        <div className="scroll fades h-full px-3.5 pt-1.5">
          <ul>
            {rows.map(([words, state]) => {
              const [mark, say, colour] = MARK[state];
              return (
                <li key={words} className="flex min-h-[31px] items-center gap-3 border-b border-[#c9995026]">
                  <span className={`w-4 text-center font-[system-ui] ${colour}`}>{mark}</span>
                  <span className="flex-1">{words}</span>
                  <span className={`text-[17px] ${colour}`}>
                    {state === "waiting" && words.startsWith("Maps") && art?.state === "copying" ? "Copying" : say}
                  </span>
                </li>
              );
            })}
          </ul>
          {why.map((w) => (
            <p key={w} className="pt-1.5 text-[17px] leading-[20px] text-danger">
              {w}
            </p>
          ))}
          <p className="soft pt-1.5 text-[17px] leading-[20px]">
            As the game starts, two of its faults are corrected in memory; the log says whether that worked. After that it is only read.
            {steps?.calls !== undefined && ` ${steps.calls} reads and ${steps.kb ?? 0} KB a second, slowest ${steps.slowest ?? 0} ms.`}
            <br />
            Log: x64/FF12DS/FF12DS.log{hello && ` · version ${hello.exporter}`}
          </p>
        </div>
      </section>
    </main>
  );
}
