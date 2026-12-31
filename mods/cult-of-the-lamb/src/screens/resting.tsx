import { Quiet } from "../parts/pieces.tsx";
import type { Topic } from "../protocol.ts";

/** Nothing to show, and why. */
export function RestingScreen({ stage, off = false, home = false }: { stage: Topic<"status">["stage"] | undefined; off?: boolean; home?: boolean }) {
  if (stage === "stopped")
    return (
      <Quiet title="The mod has stopped" text="The game goes on without it. Setup names the log file that says why. Start the game again to try once more." />
    );
  if (off) return <Quiet title="This part is off" text="The game goes on without it. Setup says what happened." />;
  if (home) return <Quiet title="No crusade now" text="Your hearts, cards and the map show up here once you set out." />;
  if (stage === "playing") return <Quiet title="One moment" text="Reading your cult." />;
  return <Quiet title="Your flock awaits" text="Open a save and your cult shows up here." />;
}
