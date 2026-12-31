import type { LinkState, TopicData } from "@mods/kit";
import { useArtTrouble } from "../art/library.ts";
import { LOG } from "../logic/words.ts";
import type { protocol } from "../protocol.ts";

const STAGES = ["The companion has started", "The game's window is there", "The game can be read", "A save is being played"];
const LINK = { waiting: "waiting", connected: "connected", stale: "silent", port_busy: "in use by another companion" };

/** How far the connection got, which versions run, and what is missing. */
export function SetupScreen({ link, hello }: { link: LinkState; hello: TopicData<typeof protocol, "hello"> | undefined }) {
  const trouble = useArtTrouble();
  const row = (name: string, value: string) => (
    <div className="flex justify-between gap-4 border-b border-ink/15 py-[6px]">
      <dt className="shrink-0 text-muted">{name}</dt>
      <dd className="min-w-0 break-words text-right">{value}</dd>
    </div>
  );
  return (
    <main className="scroll shade relative px-4 pb-3 pt-3">
      <h1 className="label text-[26px]">Setup</h1>
      <ol className="my-2 grid gap-1">
        {STAGES.map((stage, i) => {
          const done = (link === "connected" || link === "stale") && (hello?.stage ?? 0) > i;
          return (
            <li key={stage} className={`flex items-center gap-3 ${done ? "" : "text-muted"}`}>
              <span className={`pip shrink-0 ${done ? "bg-accent" : "pip-gone"}`} />
              {stage}
            </li>
          );
        })}
      </ol>
      <dl className="text-[15px]">
        {row("Link", LINK[link])}
        {row("Game", hello?.game ?? (hello?.stamp ? `not checked yet (${hello.stamp})` : "unknown"))}
        {row("Game part", hello?.exporter ?? "unknown")}
        {hello?.slowUs !== undefined && row("Slowest reading", `${(hello.slowUs / 1000).toFixed(1)} ms${hello.slowWhat ? ` (${hello.slowWhat})` : ""}`)}
        {hello && hello.off.length > 0 && row("Not read", hello.off.join(", "))}
        {trouble && row("Paintings", trouble)}
        {row("Log", LOG)}
      </dl>
      <p className="mt-2 text-[15px] text-muted">
        Reads only. Shows what your own journal, character sheet, thought cabinet and inventory show, and nothing you have not found.
      </p>
    </main>
  );
}
