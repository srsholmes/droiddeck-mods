import type { LinkState } from "@mods/kit";
import type { Data } from "../logic/found.ts";
import { LOG } from "../logic/view.ts";

interface Props {
  link: LinkState;
  hello: Data<"hello"> | undefined;
  steps: Data<"steps"> | undefined;
  status: Data<"status"> | undefined;
  save: Data<"save"> | undefined;
  hints: boolean;
  onHints: (on: boolean) => void;
}
const LINK: Record<LinkState, string> = {
  waiting: "waiting",
  connected: "connected",
  stale: "silent",
  port_busy: "in use by another companion",
};
const STAGE: Record<Data<"status">["stage"], string> = {
  starting: "starting",
  menu: "at the main menu",
  loading: "between two levels",
  playing: "in a level",
  unsupported: "another version than the one this was made for",
  stopped: "no longer read",
};
/** Written out, so that the build finds the classes. */
const MARK = {
  waiting: "mark",
  ok: "mark mark-ok",
  failed: "mark mark-failed",
};

/** The switch, how far the link got, versions, and where the log is. */
export function SetupScreen({ link, hello, steps, status, save, hints, onHints }: Props) {
  const stages = [
    ["The game was found", steps?.attached],
    ["Its version is supported", steps?.build],
    ["Its memory can be read", steps?.names],
    ["The level was found", steps?.game],
    ["Your save was found", steps?.save],
  ] as const;
  const rows: [string, string | undefined][] = [
    ["Link", LINK[link]],
    ["Game", status && STAGE[status.stage]],
    ["Save slot", save ? (save.slot?.toString() ?? "the game doesn't say") : undefined],
    ["Game version", hello?.game],
    ["Helper", hello?.exporter ?? "has not answered"],
    ["Slowest reading", steps?.slowest === undefined ? undefined : `${steps.slowest} ms`],
    ["Trouble", steps?.note],
    ["Log", LOG],
  ];
  return (
    <main className="h-full p-2 pb-1">
      <div className="frame flex h-full flex-col p-1">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3 pt-2">
          <h1 className="font-display text-[30px] leading-8 text-cream">Setup</h1>
          <button
            type="button"
            role="switch"
            aria-checked={hints}
            onClick={() => onHints(!hints)}
            className="mt-1 flex min-h-[56px] w-full items-center gap-4 text-left"
          >
            <span className="min-w-0 flex-1">
              <b className="block text-[19px] leading-6 text-cream">Hints</b>
              <span className="block text-[16px] leading-5 text-soft">Names worlds and levels you have not visited yet.</span>
            </span>
            <span className={`${hints ? "switch switch-on" : "switch"} shrink-0`}>{hints ? "On" : "Off"}</span>
          </button>
          <ol className="mt-3 grid gap-1 text-[17px] leading-6">
            {stages.map(([words, state = "waiting"]) => (
              <li key={words} className={`flex items-center gap-3 ${state === "waiting" ? "text-soft" : "text-cream"}`}>
                <span className={MARK[state]} />
                {words}
                {state === "failed" && <span className="text-[#ffb09a]">failed</span>}
              </li>
            ))}
          </ol>
          <dl className="mt-3 text-[16px] leading-6">
            {rows.map(
              ([name, value]) =>
                value !== undefined && (
                  <div key={name} className="flex justify-between gap-4">
                    <dt className="shrink-0 text-soft">{name}</dt>
                    <dd className="min-w-0 break-words text-right text-cream">{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </div>
      </div>
    </main>
  );
}
