import { useEffect, useState } from "react";
import { Quiet } from "../frame.tsx";

/** How long a start may take before we say where to look. */
const PATIENCE = 120_000;

export function WaitingScreen({ busy }: { busy: boolean }) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  if (busy) return <Quiet title="Another app is in the way" text="It uses this companion’s port. Close other companion apps, then restart the game." />;
  return (
    <Quiet
      logo
      title="Terraria"
      text={long ? "Still nothing. If the game is running, the companion did not start. This file in the game’s folder says why:" : "Waiting for the game"}
    >
      {long && <p className="mt-2 text-muted [overflow-wrap:anywhere]">DroidDeckTerraria/companion.log</p>}
    </Quiet>
  );
}
