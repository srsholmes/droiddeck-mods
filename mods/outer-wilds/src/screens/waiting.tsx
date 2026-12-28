import { useEffect, useState } from "react";
import { Quiet } from "../frame.tsx";

/** How long a start may take before we say where to look. BepInEx prepares itself on the first run. */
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
      title="Outer Wilds"
      text={long ? "Still nothing. If the game is running, the mod did not start. Two files in the game’s folder say why:" : "Waiting for the game."}
    >
      {long && (
        <p className="text-[16px] text-muted [overflow-wrap:anywhere]">
          BepInEx/LogOutput.log
          <br />
          BepInEx/plugins/DroidDeckOuterWilds/companion.log
        </p>
      )}
    </Quiet>
  );
}
