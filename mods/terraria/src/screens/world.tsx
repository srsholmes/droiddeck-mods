import { Pic } from "../art/pictures.tsx";
import { useTopic } from "../companion.ts";
import { bossList } from "../logic/next.ts";
import { Empty } from "../parts/frame.tsx";
import { useLive } from "../parts/live.ts";
import { change } from "../settings.ts";

/** Without hints: the bosses the player has met and the people who live here. Nothing about what is still to come. */
export function WorldScreen() {
  const bosses = useLive("bosses");
  const town = useLive("town");
  const status = useTopic("status");
  if (status?.multiplayer)
    return (
      <Empty pic="NPC_Head_1" title="Playing with others" text="Bosses and townsfolk belong to the whole server, so they are only shown in single player." />
    );
  const met = bosses && bossList(bosses, false).filter((b) => b.known);
  return (
    <div className="-m-1 flex h-[calc(100%+8px)] flex-col gap-2 overflow-y-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <section className="panel shrink-0 grow p-3">
        <h1 className="font-display text-[20px] text-accent">Bosses you have met</h1>
        {met?.length ? (
          <ul className={LIST}>
            {met.map(({ boss, state }) => (
              <Line
                key={boss.id}
                pic={`NPC_Head_Boss_${boss.head}`}
                name={boss.name}
                note={state === "beaten" ? "Beaten ✓" : "Not beaten"}
                good={state === "beaten"}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted">{off(status?.parts.bosses) ?? (met ? "None yet" : "Looking at your world")}</p>
        )}
      </section>
      <section className="panel shrink-0 grow p-3">
        <h1 className="font-display text-[20px] text-accent">Who lives here</h1>
        {town?.people.length ? (
          <ul className={LIST}>
            {town.people.map((p) => (
              <Line key={p.type} pic={`NPC_Head_${p.head}`} name={p.name} note={p.homeless ? `${p.role}, no room` : p.role} />
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted">{off(status?.parts.town) ?? (town ? "Nobody yet" : "Looking at your town")}</p>
        )}
      </section>
      <button type="button" onClick={() => change({ hints: true })} className="min-h-touch shrink-0 text-base text-muted">
        Hints are off. <span className="underline underline-offset-2">Turn on</span>
      </button>
    </div>
  );
}

const LIST = "mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-3 gap-y-1.5";
const off = (part: string | undefined) => (part === "off" ? "Switched off: Setup says why" : undefined);

const Line = ({ pic, name, note, good = false }: { pic: string; name: string; note: string; good?: boolean }) => (
  <li className="flex min-w-0 items-center gap-2.5">
    <Pic name={pic} size={34}>
      <span className="grid h-8 w-8 place-items-center rounded-full bg-ground/60">{name[0]}</span>
    </Pic>
    <span className="min-w-0">
      <b className="block text-[17px] leading-tight">{name}</b>
      <span className={`text-[15px] leading-tight ${good ? "text-[#9dff8f]" : "text-muted"}`}>{note}</span>
    </span>
  </li>
);
