import { useTopic } from "../companion.ts";
import { Quiet } from "../parts/frame.tsx";

/** Connected, but no save is loaded. */
export function TitleScreen() {
  const status = useTopic("status");
  return <Quiet title="Hollow Knight" text={status ? "Connected. Choose your save." : "Connected. Waiting for the first news."} />;
}

/** In place of a tab that has nothing to show. off: the mod gave up on that part. */
export function NotRead({ off, old = false }: { off: boolean; old?: boolean }) {
  if (old) return <Quiet title="Start the game again" text="The companion was updated while it ran." />;
  if (off) return <Quiet title="Not in this version" text="The mod could not read this from your version of the game. Setup has the details." />;
  return <Quiet title="One moment" text="Reading your save." />;
}
