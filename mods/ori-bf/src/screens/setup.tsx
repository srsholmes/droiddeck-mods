import type { LinkState, TopicData } from "@mods/kit";
import type { ReactNode } from "react";
import { LOG } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

type Topic<K extends keyof (typeof protocol)["topics"]> = TopicData<typeof protocol, K> | undefined;
interface Props {
  link: LinkState;
  hello: Topic<"hello">;
  status: Topic<"status">;
  pictures: Topic<"pictures">;
  /** The map has arrived. */
  map: boolean;
}

/** How far the connection got, which versions run, and what is missing. */
export function SetupScreen({ link, hello, status, pictures, map }: Props) {
  const row = (name: string, value: ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-ink/10 py-1.5">
      <dt className="shrink-0 text-muted">{name}</dt>
      <dd className="min-w-0 break-words text-right">{value}</dd>
    </div>
  );
  const stages: [string, boolean][] = [
    ["The companion runs in the game", hello !== undefined],
    ["A save is being played", status?.stage === "playing"],
    ["The game's map has been read", map],
    ["The game's pictures are ready", pictures?.art === true],
  ];
  const failed = pictures?.failed.length ?? 0;
  return (
    <div className="scroll page px-4 py-4">
      <h1 className="name shade">Setup</h1>
      <ol className="shade my-3 grid gap-1.5">
        {stages.map(([stage, done]) => (
          <li key={stage} className={`flex items-center gap-3 ${done ? "" : "text-muted"}`}>
            <span className={`medal h-[18px] w-[18px] ${done ? "medal-gold" : "medal-empty"}`} />
            {stage}
          </li>
        ))}
      </ol>
      <dl className="shade">
        {row("Link", { waiting: "waiting", connected: "connected", stale: "silent", port_busy: "in use by another companion" }[link])}
        {row("Game", hello ? (hello.game ?? `not checked yet (${hello.stamp ?? "unknown"})`) : "unknown")}
        {row("Game side", hello?.exporter ?? "unknown")}
        {row(
          "Pictures",
          pictures
            ? pictures.art
              ? `ready, ${pictures.maps.length} painted ${pictures.maps.length === 1 ? "map" : "maps"}${failed ? `, ${failed} failed` : ""}`
              : "could not be copied"
            : "being copied",
        )}
        {status?.slowMs !== undefined && row("Slowest reading", `${status.slowMs} ms${status.slowWhat ? ` (${status.slowWhat})` : ""}`)}
        {status && status.off.length > 0 && row("Missing in this version", status.off.join(", "))}
        {status?.error && row("Last trouble", status.error)}
        {row("Log", LOG)}
      </dl>
      <p className="shade mt-3 text-[16px] text-muted">Reads only. Everything here comes from the running game.</p>
    </div>
  );
}
