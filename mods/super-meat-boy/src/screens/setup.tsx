import type { LinkState, TopicData } from "@mods/kit";
import type { FactsState } from "../art/files.ts";
import { FACTS, LOG, STAGES } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;
interface Props {
  link: LinkState;
  hello: Topic<"hello">;
  steps: Topic<"steps">;
  status: Topic<"status">;
  facts: FactsState;
  hints: boolean;
  onHints: (on: boolean) => void;
}
const DOT = { waiting: "", ok: "dot-ok", failed: "dot-failed" };
const LINK: Record<LinkState, string> = { waiting: "waiting", connected: "connected", stale: "silent", port_busy: "in use by another companion" };

/** The Hints switch, how far the link got, versions, and where the log is. */
export function SetupScreen({ link, hello, steps, status, facts, hints, onHints }: Props) {
  const stages = [
    ["The game was found", steps?.attached],
    ["Its version is supported", steps?.build],
    ["Your save was read", steps?.progress],
    ["Level names and A+ times", facts.state === "ready" ? "ok" : facts.state === "failed" ? "failed" : "waiting"],
  ] as const;
  const rows: [string, string | undefined][] = [
    ["Link", LINK[link]],
    ["Game", status && STAGES[status.stage]],
    ["Names, A+ times", `${FACTS[facts.state]}${facts.why ? `: ${facts.why}` : ""}`],
    ["Game version", hello?.game],
    ["Helper", hello?.exporter ?? "has not answered"],
    ["Slowest reading", steps?.slowest === undefined ? undefined : `${steps.slowest} ms`],
    ["Trouble", steps?.note],
    ["Log", LOG],
  ];
  return (
    <main className="shade m-2 min-h-0 flex-1 overflow-y-auto px-4 py-2">
      <h1 className="text-[26px]">Setup</h1>
      <button
        type="button"
        role="switch"
        aria-checked={hints}
        onClick={() => onHints(!hints)}
        className="flex min-h-touch w-full items-center justify-between gap-4 text-left"
      >
        <span>
          <span className="block text-[22px] leading-tight">Hints</span>
          <span className="block text-[17px] leading-tight text-muted">Marks levels that hide a warp zone you have not found.</span>
        </span>
        <span className={`switch ${hints ? "switch-on" : ""}`}>{hints ? "On" : "Off"}</span>
      </button>
      <ol className="my-3 grid gap-1 text-[18px]">
        {stages.map(([words, state = "waiting"]) => (
          <li key={words} className={`flex items-center gap-3 ${state === "waiting" ? "text-muted" : ""}`}>
            <span className={`dot ${DOT[state]}`} />
            {words}
            {state === "failed" && <span className="text-blood">failed</span>}
          </li>
        ))}
      </ol>
      <dl className="text-[17px]">
        {rows.map(
          ([name, value]) =>
            value !== undefined && (
              <div key={name} className="flex justify-between gap-4 py-[3px]">
                <dt className="shrink-0 text-muted">{name}</dt>
                <dd className="min-w-0 break-words text-right">{value}</dd>
              </div>
            ),
        )}
      </dl>
    </main>
  );
}
