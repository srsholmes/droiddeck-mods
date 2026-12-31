import type { LinkState } from "@mods/kit";
import type { FileState } from "../art/files.ts";
import type { Data } from "../logic/view.ts";
import { LOG, PICTURE, STAGES } from "../logic/words.ts";
import { Title } from "../parts/piece.tsx";
import { Card, Switch, WordButton } from "../parts/plates.tsx";

interface Props {
  link: LinkState;
  hello: Data<"hello"> | undefined;
  steps: Data<"steps"> | undefined;
  status: Data<"status"> | undefined;
  picture: FileState;
  rings: boolean;
  onRings: (on: boolean) => void;
  all: boolean;
  onAll: (on: boolean) => void;
  onClose: () => void;
}
/** Written out, so that the build finds the classes. */
const MARK = { waiting: "step", ok: "step step-ok", failed: "step step-failed" };
const LINK: Record<LinkState, string> = { waiting: "waiting", connected: "connected", stale: "silent", port_busy: "in use by another companion" };

/** The two switches, how far the link got, versions, and where the log is. */
export function SetupScreen({ link, hello, steps, status, picture, rings, onRings, all, onAll, onClose }: Props) {
  const stages = [
    ["The game was found", steps?.attached],
    ["Its version is supported", steps?.build],
    ["Its files can be read", steps?.files],
    ["The act and the player were found", steps?.scene],
    ["Your save was found", steps?.save],
  ] as const;
  const rows: [string, string | undefined][] = [
    ["Link", LINK[link]],
    ["Game", status && STAGES[status.stage]],
    ["Game version", hello?.game],
    ["Picture of the act", PICTURE[picture]],
    ["Helper", hello?.exporter ?? "has not answered"],
    ["Slowest reading", steps?.slowest === undefined ? undefined : `${steps.slowest} ms`],
    ["Trouble", steps?.note],
    ["Log", LOG],
  ];
  return (
    <Card>
      <main className="flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between pb-2 pl-5 pr-3 pt-2">
          <h1>
            <Title text="Setup" />
          </h1>
          <WordButton onClick={onClose}>Close</WordButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#0b0d1a] px-5 py-2">
          <Switch
            name="Giant rings"
            text="Shows them on the map, with the way to the nearest. They lead to the special stages with the emeralds."
            on={rings}
            onChange={onRings}
          />
          <Switch name="Show all" text="The whole act on the map, also what you have not seen yet." on={all} onChange={onAll} />
          <ol className="my-3 grid gap-1 text-[17px] leading-6">
            {stages.map(([words, state = "waiting"]) => (
              <li key={words} className={`flex items-center gap-3 ${state === "waiting" ? "text-muted" : ""}`}>
                <span className={MARK[state]} />
                {words}
                {state === "failed" && <span className="text-[#ff8fa8]">failed</span>}
              </li>
            ))}
          </ol>
          <dl className="text-[16px]">
            {rows.map(
              ([name, value]) =>
                value !== undefined && (
                  <div key={name} className="flex justify-between gap-4 py-0.5">
                    <dt className="shrink-0 text-muted">{name}</dt>
                    <dd className="min-w-0 break-words text-right">{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </div>
      </main>
    </Card>
  );
}
