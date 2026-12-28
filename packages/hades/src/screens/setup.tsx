import { HintsSwitch } from "../parts/hints-switch.tsx";
import { Backdrop } from "../parts/pictures.tsx";
import { CheckList, checks, useArtLine, type Known } from "./idle.tsx";
import { useRunView } from "./context.ts";

/** The connection and the switch for hints, during a run. */
export function SetupScreen({ known }: { known: Known }) {
  const { game } = useRunView();
  return (
    <>
      <Backdrop view="idle" />
      <main className="scrolls absolute inset-y-0 left-0 right-16 flex flex-col gap-4 px-4 py-3">
        <h2>Setup</h2>
        <HintsSwitch />
        <CheckList list={checks(known, useArtLine())} />
        {game.log && <p className="break-words text-base font-medium leading-5 text-muted">Log: {game.log}</p>}
      </main>
    </>
  );
}
