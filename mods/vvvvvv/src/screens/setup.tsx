import type { LinkState, TopicData } from "@mods/kit";
import type { ArtState } from "../art/files.ts";
import { ART, LOG, STAGES } from "../logic/words.ts";
import { Window } from "../parts/window.tsx";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;
interface Props {
  link: LinkState;
  hello: Topic<"hello">;
  steps: Topic<"steps">;
  status: Topic<"status">;
  art: { state: ArtState; why?: string };
  hints: boolean;
  onHints: (on: boolean) => void;
}
const LAMP = { waiting: "", ok: "lamp-ok", failed: "lamp-failed" };
const LINK: Record<LinkState, string> = { waiting: "waiting", connected: "connected", stale: "silent", port_busy: "taken by another companion" };

/** The Hints switch, how far the link got, versions, and where the log is. */
export function SetupScreen({ link, hello, steps, status, art, hints, onHints }: Props) {
  const lamps = [
    ["Game found", "Game not found", steps?.attached],
    ["Version known", "Version unknown", steps?.build],
    ["Numbers found", "Numbers not found", steps?.data],
    ["Pictures read", "Pictures not read", art.state === "ready" ? "ok" : art.state === "failed" ? "failed" : "waiting"],
  ] as const;
  const rows: [string, string | undefined][] = [
    ["Link", LINK[link]],
    ["Game", status && STAGES[status.stage]],
    ["Game version", hello?.game],
    ["Helper", hello?.exporter ?? "no answer yet"],
    ["Pictures", `${ART[art.state]}${art.why ? `: ${art.why}` : ""}`],
    ["Slowest read", steps?.slowest === undefined ? undefined : `${steps.slowest} ms`],
    ["Trouble", steps?.note],
    ["Log", LOG],
  ];
  return (
    <main className="flex min-h-0 flex-1 p-[7px]">
      <Window className="flex-1">
        <div className="t4 h-full overflow-y-auto px-3 py-2">
          <button
            type="button"
            role="switch"
            aria-checked={hints}
            onClick={() => onHints(!hints)}
            className="flex min-h-touch w-full items-center justify-between gap-4 text-left"
          >
            <span>
              <span className="t5 number block">Hints</span>
              <span className="block text-muted">Marks trinkets you have not found on the map.</span>
            </span>
            <span className={`t5 shrink-0 ${hints ? "text-accent" : "text-muted"}`}>{hints ? "[ON]" : "[OFF]"}</span>
          </button>
          <ol className="my-3 grid gap-x-4 gap-y-2 landscape:grid-cols-2">
            {lamps.map(([words, failed, state = "waiting"]) => (
              <li key={words} className={`flex items-center gap-2 ${state === "waiting" ? "text-muted" : state === "failed" ? "text-danger" : ""}`}>
                <span className={`lamp ${LAMP[state]}`} />
                {state === "failed" ? failed : words}
              </li>
            ))}
          </ol>
          <dl>
            {rows.map(
              ([name, value]) =>
                value !== undefined && (
                  <div key={name} className="flex justify-between gap-4 py-[3px]">
                    <dt className="shrink-0 text-muted">{name}</dt>
                    <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </div>
      </Window>
    </main>
  );
}
