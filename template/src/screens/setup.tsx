import type { TopicData } from "@mods/kit";
import type { protocol } from "../protocol.ts";

type Hello = TopicData<typeof protocol, "hello">;
type Stage = TopicData<typeof protocol, "status">["stage"];

/** What the game side writes while it runs, from the game's folder. */
export const LOG = "mods/my-game-companion/companion.log";

const STAGES: Record<Stage, string> = {
  starting: "the game is starting",
  menu: "at the menu",
  playing: "reading the game",
  unsupported: "stopped: unknown game version",
  stopped: "stopped after an error",
};

/** How far the link got, so that one look tells what is missing. */
export function SetupScreen({ hello, stage }: { hello: Hello | undefined; stage: Stage | undefined }) {
  const facts = [
    ["Mod", hello?.exporter ?? "has not answered"],
    ["Game", hello?.game ?? "unknown version"],
    ["State", stage ? STAGES[stage] : "nothing heard yet"],
    ["Log", LOG],
  ] as const;
  return (
    <main className="h-full overflow-y-auto p-4">
      <h1 className="font-display text-2xl">Setup</h1>
      <dl className="mt-2 space-y-2 text-lg">
        {facts.map(([name, value]) => (
          <div key={name} className="flex gap-3">
            <dt className="w-16 shrink-0 text-muted">{name}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
