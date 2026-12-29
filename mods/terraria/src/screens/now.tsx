import type { ReactNode } from "react";
import { Pic } from "../art/pictures.tsx";
import { useTopic } from "../companion.ts";
import { EVENTS } from "../data/words.ts";
import { eventText } from "../logic/events.ts";
import { wayTo } from "../logic/map.ts";
import type { Me, World } from "../protocol.ts";

/** The first tab when the player keeps the map on top: all the map screen says besides the map, with room to say it large. */
export function NowScreen({ me, world }: { me: Me | undefined; world: World | undefined }) {
  const off = useTopic("status")?.parts.me === "off";
  const events = world?.events.filter((e) => EVENTS[e] && !EVENTS[e].quiet) ?? [];
  const effects = [...(me?.buffs ?? [])].sort((a, b) => Number(b.bad) - Number(a.bad));
  const few = effects.length <= 4;
  return (
    <div className="flex h-full flex-col gap-2">
      {me?.dead && (
        <p className="panel red shrink-0 px-3 py-2 text-center font-display text-[24px]">{me.respawn ? `You died. Back in ${me.respawn}` : "You died"}</p>
      )}
      {events.length > 0 && world && (
        <div className="flex shrink-0 gap-2">
          {events.map((e) => (
            <p key={e} className={`panel ${EVENTS[e]!.bad ? "red" : ""} flex-1 px-3 py-1.5 text-center font-display text-[20px]`}>
              {eventText(e, world)}
            </p>
          ))}
        </div>
      )}
      <div className="flex min-h-0 flex-1 gap-2 max-[459px]:flex-col">
        <Box title="Effects on you" grow>
          {effects.length > 0 ? (
            <ul className={`grid gap-y-2 ${few ? "" : "grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-x-2"}`}>
              {effects.map((b) => (
                <li key={b.id} className={`flex items-center ${few ? "gap-3" : "gap-2"}`}>
                  <span className={`shrink-0 rounded shadow-[0_0_0_2px_#0b0c1e] ${b.bad ? "outline outline-2 outline-[#ff6a5c]" : ""}`}>
                    <Pic name={`Buff_${b.id}`} size={few ? 42 : 30}>
                      <i className={`h-7 w-7 rounded ${b.bad ? "bg-danger" : "bg-panel"}`} />
                    </Pic>
                  </span>
                  <span className={`min-w-0 leading-tight ${few ? "text-[21px]" : "text-[15px]"} ${b.bad ? "text-[#ffb0a4]" : ""}`}>
                    {b.name}
                    {b.seconds !== undefined && <b className="block">{b.seconds >= 60 ? `${Math.floor(b.seconds / 60)}m` : `${b.seconds}s`}</b>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{off ? "Switched off: Setup says why" : me ? "None right now" : "Looking for you"}</p>
          )}
        </Box>
        {me && world && (
          <Box title="Your way">
            <ul className="flex flex-col gap-3">
              {me.death && !me.dead && <Way pic="MapDeath" name="Where you died" way={wayTo(me, me.death)} />}
              {world.bed && <Way pic="UI/SpawnBed" name="Your bed" way={wayTo(me, world.bed)} />}
              <Way pic="UI/SpawnPoint" name="World start" way={wayTo(me, world.home)} />
            </ul>
          </Box>
        )}
      </div>
    </div>
  );
}

const Box = ({ title, grow = false, children }: { title: string; grow?: boolean; children: ReactNode }) => (
  <section className={`panel flex min-h-0 flex-col p-1.5 ${grow ? "min-w-0 flex-1" : "w-[205px] shrink-0 max-[459px]:w-auto"}`}>
    <h1 className="px-2 pt-1 font-display text-[20px] text-accent">{title}</h1>
    <div className="list min-h-0 flex-1 px-2 pb-4 pt-2">{children}</div>
  </section>
);

const Way = ({ pic, name, way }: { pic: string; name: string; way: string }) => (
  <li className="flex items-center gap-2.5">
    <Pic name={pic} size={28}>
      <i className="h-4 w-4 rounded-full border-2 border-ground bg-accent" />
    </Pic>
    <span className="min-w-0 leading-tight">
      <span className="block text-base text-muted">{name}</span>
      {way}
    </span>
  </li>
);
