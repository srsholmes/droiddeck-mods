import type { TopicData } from "@mods/kit";
import { Fact, GOLD, PALE, RED } from "../parts/figures.tsx";
import { Time } from "../parts/time.tsx";
import { Window } from "../parts/window.tsx";
import type { protocol } from "../protocol.ts";

interface Props {
  title: string | undefined;
  run: TopicData<typeof protocol, "run"> | undefined;
  seconds: number | undefined;
}
/** A level made by a player: it is not on the ship's map, so its title and the numbers. */
export const LevelScreen = ({ title, run, seconds }: Props) => (
  <main className="flex min-h-0 flex-1 p-[9px]">
    <Window className="flex-1" stars>
      <div className="flex h-full flex-col justify-evenly gap-3 px-6 py-4">
        <h2 className="t6 text-center text-accent [overflow-wrap:anywhere]">{title ?? "No title"}</h2>
        <div className="mx-auto grid gap-4">
          {run && (
            <>
              <Fact sign="trinket" colour={GOLD} name="Trinkets">
                {run.trinkets.length}
              </Fact>
              <Fact sign="sadHead" colour={RED} name="Deaths">
                {run.deaths}
              </Fact>
            </>
          )}
          {seconds !== undefined && (
            <Fact sign="clock" colour={PALE} name="Time">
              <Time seconds={seconds} />
            </Fact>
          )}
        </div>
      </div>
    </Window>
  </main>
);
