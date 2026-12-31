import type { TopicData } from "@mods/kit";
import { CrewRow, Fact, GOLD, PALE } from "../parts/figures.tsx";
import { Time } from "../parts/time.tsx";
import { Window } from "../parts/window.tsx";
import type { protocol } from "../protocol.ts";

type Saves = TopicData<typeof protocol, "saves">;

/** On the title screen: the saves there are to go on with. */
export function TitleScreen({ saves }: { saves: Saves | undefined }) {
  const list = [
    ["Last teleporter", saves?.auto],
    ["Quicksave", saves?.quick],
  ] as const;
  const some = list.filter(([, save]) => save !== undefined);
  return (
    <main className="flex min-h-0 flex-1 gap-[9px] p-[7px] portrait:flex-col">
      {some.length === 0 && (
        <Window className="flex-1" stars>
          <div className="grid h-full place-items-center p-6 text-center">
            <p className="t5 text-muted">{saves ? "No save yet" : "Your saves are not read yet"}</p>
          </div>
        </Window>
      )}
      {some.map(
        ([name, save]) =>
          save && (
            <Window key={name} className="flex-1" stars>
              <section className="flex h-full flex-col justify-evenly gap-2 px-4 py-3">
                <h2 className="t4 whitespace-nowrap text-center text-accent">{name}</h2>
                <CrewRow aboard={save.crew} size={5} className="deck flex justify-between" />
                <Fact sign="trinket" colour={GOLD} name="Trinkets">
                  {save.trinkets}/20
                </Fact>
                <Fact sign="clock" colour={PALE} name="Time">
                  <Time seconds={save.seconds} />
                </Fact>
              </section>
            </Window>
          ),
      )}
    </main>
  );
}
