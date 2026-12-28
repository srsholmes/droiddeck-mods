import type { TopicData } from "@mods/kit";
import { HintsSwitch } from "../parts/hints-switch.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;

const STAGES = { starting: "Dead Cells is loading", menu: "Start or continue a run", run: "Reading your run…", stopped: "The companion has stopped" };

/** Between runs and as Setup during one, the first thing to look at when something is wrong: how far each step got. */
export function StatusScreen({ setup, hello, status, art }: { setup?: boolean; hello: Topic<"hello">; status: Topic<"status">; art: Topic<"art"> }) {
  const stage = status?.stage ?? "starting";
  const steps: [string, string, boolean | undefined][] = [
    ["Mod", hello ? `connected, ${hello.exporter}` : "waiting", hello ? true : undefined],
    [
      "Game",
      hello?.game === undefined ? "waiting" : `version ${hello.game}${hello.tested ? "" : ", not tested with this companion"}`,
      hello?.game === undefined ? undefined : hello.tested === true,
    ],
    ["Art", !art ? "reading the game's files" : art.ready ? "ready" : `missing. ${art.problem ?? ""}`, art?.ready],
    [
      "Run",
      stage === "stopped" ? (status?.problem ?? "stopped") : stage === "run" ? "found" : "not started",
      stage === "stopped" ? false : stage === "run" ? true : undefined,
    ],
  ];
  if (status?.missing?.length) steps.push(["Without", `${status.missing.join(", ")}. This version of the game does not hand it out`, false]);
  return (
    <main className="flex h-full min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
      <h1 className="outlined mt-auto font-display text-4xl">{setup ? "Setup" : STAGES[stage]}</h1>
      <ul className="space-y-1.5">
        {steps.map(([name, text, ok]) => (
          <li key={name} className="outlined flex gap-3 text-xl leading-6">
            <span className="copper w-20 flex-none">{name}</span>
            <span className={`min-w-0 break-words ${ok === false ? "text-[#ff9a8c]" : ok ? "text-[#9fe0a8]" : "text-muted"}`}>{text}</span>
          </li>
        ))}
      </ul>
      {stage === "stopped" ? (
        <p className="outlined text-lg">The game is fine to play on. Details are in coremod/dead-cells-companion.log.</p>
      ) : (
        <p className="outlined text-lg text-muted">Steam achievements are off while this companion is on.</p>
      )}
      <div className="mb-auto">
        <HintsSwitch />
      </div>
    </main>
  );
}
