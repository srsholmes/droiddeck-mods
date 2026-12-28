import type { LinkState, TopicData } from "@mods/kit";
import type { ReactNode } from "react";
import { LOG } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

const STAGES = ["The companion has started", "The game's window is there", "The game can be read", "A save is being played"];

/** The hints switch, how far the connection got, which versions run, and what is missing. */
export function SetupScreen({
  link,
  hello,
  pictures,
  hints,
  onHints,
}: {
  link: LinkState;
  hello: TopicData<typeof protocol, "hello"> | undefined;
  pictures: TopicData<typeof protocol, "pictures"> | undefined;
  hints: boolean;
  onHints(on: boolean): void;
}) {
  const row = (name: string, value: ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-ink/10 py-1">
      <dt className="text-muted">{name}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
  const failed = pictures?.failed.length ?? 0;
  return (
    <div className="scroll page px-4 pb-2 pt-3">
      <h1 className="name shade">Setup</h1>
      <button
        type="button"
        role="switch"
        aria-checked={hints}
        onClick={() => onHints(!hints)}
        className="shade flex min-h-touch w-full items-center justify-between text-[20px] font-extrabold"
      >
        Hints
        <span className={`switch ${hints ? "switch-on" : ""}`} />
      </button>
      <p className="shade text-[16px] text-muted">Counts all that is still to be found in an area, on your map or not, and can show where it is.</p>
      <ol className="shade my-2 grid gap-1">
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
      <p className="shade mt-2 text-[15px] text-muted">Reads only. What a shard does is said in our own words.</p>
    </div>
  );
}
