import type { LinkState, TopicData } from "@mods/kit";
import type { ReactNode } from "react";
import { LOG } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

const STAGES = ["The companion has started", "The game's window is there", "The game can be read", "A save is being played"];

/** How far the connection got, which versions run, and what is missing. */
export function SetupScreen({
  link,
  hello,
  pictures,
}: {
  link: LinkState;
  hello: TopicData<typeof protocol, "hello"> | undefined;
  pictures: TopicData<typeof protocol, "pictures"> | undefined;
}) {
  const row = (name: string, value: ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-ink/10 py-1.5">
      <dt className="text-muted">{name}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
  const failed = pictures?.failed.length ?? 0;
  return (
    <div className="scroll page px-4 py-4">
      <h1 className="name shade">Setup</h1>
      <ol className="shade my-3 grid gap-1.5">
        {STAGES.map((stage, i) => {
          const done = (hello?.stage ?? 0) > i;
          return (
            <li key={stage} className={`flex items-center gap-3 ${done ? "" : "text-muted"}`}>
              <span className={`medal h-[18px] w-[18px] ${done ? "medal-gold" : "medal-empty"}`} />
              {stage}
            </li>
          );
        })}
      </ol>
      <dl className="shade">
        {row("Link", { waiting: "waiting", connected: "connected", stale: "silent", port_busy: "in use by another companion" }[link])}
        {row("Game", hello ? (hello.game ?? `not checked yet (${hello.stamp ?? "unknown"})`) : "unknown")}
        {row("Game part", hello?.exporter ?? "unknown")}
        {row(
          "Pictures",
          pictures
            ? pictures.art
              ? `ready, ${pictures.maps.length} painted ${pictures.maps.length === 1 ? "map" : "maps"}${failed ? `, ${failed} failed` : ""}`
              : "could not be copied"
            : "not copied yet",
        )}
        {hello?.slowUs !== undefined && row("Slowest reading", `${(hello.slowUs / 1000).toFixed(1)} ms${hello.slowWhat ? ` (${hello.slowWhat})` : ""}`)}
        {hello && hello.off.length > 0 && row("Missing in this version", hello.off.join(", "))}
        {row("Log", LOG)}
      </dl>
      <p className="shade mt-3 text-[16px] text-muted">
        Reads only. Counts, places and quest words come from the running game; what a shard does is said in our own words.
      </p>
    </div>
  );
}
