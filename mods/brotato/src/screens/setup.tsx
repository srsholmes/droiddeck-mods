import type { TopicData } from "@mods/kit";
import { useWhyNoPictures } from "../art/art.ts";
import { useLink, useTopic } from "../companion.ts";
import type { protocol } from "../protocol.ts";

type Status = TopicData<typeof protocol, "status">;

/** What the game side writes while it runs, from the game's folder. */
export const LOG = "droiddeck-companion/companion.log";

const STAGES: Record<Status["stage"], string> = {
  starting: "the game is starting",
  menu: "at the menu",
  playing: "reading your run",
  unsupported: "stopped: unknown game version",
};
const PARTS = { run: "the run", offers: "the shop", stats: "your stats", build: "your build" };

/** How far the link got, so that one look tells what is missing. */
export function SetupScreen() {
  const link = useLink();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const noPictures = useWhyNoPictures();
  const facts = [
    ["Link", link === "stale" ? "no signal" : "connected"],
    ["Mod", hello?.exporter ?? "has not answered"],
    ["Game", hello?.game ?? "unknown version"],
    ["State", status ? STAGES[status.stage] : "nothing heard yet"],
    ...(status?.off ? [["Stopped", `${status.off.map((part) => PARTS[part]).join(", ")}, after three errors. Start the game again to try once more.`]] : []),
    ...(noPictures ? [["Pictures", `none: ${noPictures}`]] : []),
    ["Log", `${LOG}, in the game's folder`],
  ] as const;
  return (
    <main className="scroll h-full px-2.5 pb-2.5 pt-2">
      <section className="board min-h-full px-4 py-3">
        <h1 className="outlined text-[24px] font-extrabold">Setup</h1>
        <dl className="mt-1 space-y-2 text-[18px] leading-tight">
          {facts.map(([name, value]) => (
            <div key={name} className="flex gap-3">
              <dt className="w-[78px] shrink-0 text-muted">{name}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[16px] leading-tight text-muted">This page only reads. In a game for several players it shows the first one.</p>
      </section>
    </main>
  );
}
