import type { Status } from "../protocol.ts";
import { Quiet } from "../parts/frame.tsx";

const GAME = "Outer Wilds";

/** Connected, but there is nothing to show right now: why, in one calm message. off: the mod gave up on this part. */
export function RestingScreen({ stage, off = false }: { stage: Status["stage"] | undefined; off?: boolean }) {
  if (!stage) return <Quiet title={GAME} text="Connected. Waiting for the first news." />;
  if (stage === "stopped") return <Quiet title="The mod has stopped" text="The game goes on without it. Setup says what went wrong." />;
  if (stage === "title") return <Quiet title={GAME} text="Connected. Choose your expedition." />;
  if (off) return <Quiet title="Not in this version" text="The mod could not read this from your version of the game. Setup has the details." />;
  if (stage === "loading") return <Quiet title="One moment" text="Opening your eyes." />;
  if (stage === "elsewhere") return <Quiet title="Out of reach" text="There is nothing to show here. Your log is safe." />;
  return <Quiet title="One moment" text="Reading the game." />;
}
