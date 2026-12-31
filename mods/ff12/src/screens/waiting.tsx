import { UNSUPPORTED, useLinkWords } from "@mods/ui";
import { useLink, useTopic } from "../companion.ts";
import { Sign } from "../parts/sign.tsx";

const GAME = "Final Fantasy XII";
const START = "Load a save and the map unrolls here.";
const WAITING = { title: `Waiting for ${GAME}`, text: START };
/** What to say while the helper answers but there is no game to show. */
const SCENES: Record<string, { title: string; text: string }> = {
  starting: { ...WAITING, text: "The game is starting." },
  unsupported: UNSUPPORTED,
  stopped: {
    title: "The companion stopped reading",
    text: "The game itself is fine. Setup says why.",
  },
};

/** Nothing to show yet, or never: which of the reasons it is. */
export function WaitingScreen() {
  const link = useLink();
  const scene = useTopic("scene")?.at;
  const words = useLinkWords(link, GAME, {
    start: START,
    log: "x64/FF12DS/FF12DS.log",
  });
  const say = words && words.kind !== "quiet" ? words : ((scene && SCENES[scene]) ?? WAITING);
  return (
    <main className="absolute inset-0 grid place-items-center p-7">
      <div className="plate flex w-full max-w-[420px] flex-col items-center gap-3 px-6 py-9 text-center">
        <Sign of="rail" name="map" size={92} />
        <h1 className="title struck text-[29px] leading-[34px]">{say.title}</h1>
        <p className="text-muted">{say.text}</p>
      </div>
    </main>
  );
}
