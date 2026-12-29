import { PlacePicker } from "@mods/ui";
import { useDisplay } from "../display.ts";
import { HintsSwitch } from "../parts/hints-switch.tsx";
import { Backdrop } from "../parts/pictures.tsx";
import { CheckList, checks, useArtLine, type Known } from "./idle.tsx";
import { useRunView } from "./context.ts";

/** The connection, the switch for hints and where to show what both screens can, during a run. */
export function SetupScreen({ known }: { known: Known }) {
  const { game } = useRunView();
  return (
    <>
      <Backdrop view="idle" />
      <main className="scrolls absolute inset-y-0 left-0 right-16 flex flex-col gap-4 px-4 py-3">
        <h2>Setup</h2>
        <HintsSwitch />
        <WhereToShow />
        <CheckList list={checks(known, useArtLine())} />
        {game.log && <p className="break-words text-base font-medium leading-5 text-muted">Log: {game.log}</p>}
      </main>
    </>
  );
}

/** The player's choice for each part that both screens can show. */
function WhereToShow() {
  const { game } = useRunView();
  const { places, refused } = useDisplay();
  if (!places) return null;
  const labels = { money: "Money", boons: "Boons", health: game.healthWords };
  return (
    <section className="shrink-0 space-y-2">
      <h3>Where to show it</h3>
      <p className="text-[17px] font-bold leading-5 text-muted">Bottom hides it on the game's own screen during a run, as long as this page is there.</p>
      <PlacePicker
        places={places}
        labels={labels}
        label="text-[20px] font-extrabold leading-6"
        button={(on) => `border-2 bg-black/60 text-[19px] font-extrabold ${on ? "border-accent text-good" : "border-rim"}`}
      />
      {refused.length > 0 && (
        <p className="text-[17px] font-bold leading-5 text-muted">
          The game could not hide this, so it still shows it: {refused.map((p) => labels[p]).join(", ")}
        </p>
      )}
    </section>
  );
}
