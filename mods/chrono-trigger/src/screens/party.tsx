import type { TopicData } from "@mods/kit";
import type { Tables } from "../art/tables.ts";
import { HEROES } from "../data/heroes.ts";
import { nextTech, secret, together, type Known } from "../logic/techs.ts";
import { usePicture, Window } from "../parts/art.tsx";
import { HintsOff } from "../parts/hints.tsx";
import { useSettings } from "../parts/settings.ts";
import type { protocol } from "../protocol.ts";

type Member = TopicData<typeof protocol, "party">["members"][number];

/** The three in front as the game's paintings, what each learns next, and what they do together. */
export function PartyScreen({
  members,
  story,
  tables,
  known,
  names,
}: {
  members: readonly Member[];
  /** The story counter, 0 while it is not known. */
  story: number;
  tables: Tables | undefined;
  known: Known;
  names: ReadonlyMap<number, string>;
}) {
  const { hints } = useSettings();
  const front = members.filter((m) => m.front);
  const joint =
    tables &&
    together(
      tables.techs,
      front.map((m) => m.id),
      known,
    );
  /* a tech together that waits for a lesson nobody has heard of yet */
  const untold = joint?.next?.lacks.some((l) => secret(l.hero, l.needs, known.get(l.hero) ?? 0, story));
  return (
    <main className="stage absolute inset-0 flex flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1">
        {front.map((m) => (
          <Hero key={m.id} hints={hints} hero={m} story={story} tables={tables} name={names.get(m.id)!} />
        ))}
      </div>
      {joint && (hints ? joint.total > 0 : joint.ready.length > 0) && (
        <Window className="m-2 mt-1.5 px-2 pb-0.5">
          <p>
            <span className="soft">Together: </span>
            {joint.ready.length ? joint.ready.map((t) => t.name ?? "a tech").join(", ") : "nothing yet"}
          </p>
          {hints && joint.next && untold && <p className="soft text-[17px] leading-[20px]">More with the story</p>}
          {hints && joint.next && !untold && (
            <p className="soft text-[17px] leading-[20px]">
              Next: {joint.next.tech.name ?? "a tech"}, when{" "}
              {joint.next.lacks
                .map((l) => {
                  const tech = tables.techs.find((t) => t.by.length === 1 && t.by[0]!.hero === l.hero && t.by[0]!.needs === l.needs);
                  return `${names.get(l.hero) ?? HEROES[l.hero]!.name} knows ${tech?.name ?? "more"}`;
                })
                .join(" and ")}
            </p>
          )}
          {hints && !joint.next && <p className="text-[17px] leading-[20px] text-[rgb(var(--green))]">✓ All of them learned</p>}
        </Window>
      )}
      {!hints && <HintsOff className="mx-3" />}
    </main>
  );
}

function Hero({ hints, hero, story, name, tables }: { hints: boolean; hero: Member; story: number; name: string; tables: Tables | undefined }) {
  const painted = usePicture(`figure:${hero.id}`);
  const next = nextTech(hero.id, hero.techs);
  const untold = next && secret(hero.id, next.nth, hero.techs, story);
  /* the last one learned, by the game's own order */
  const last = tables?.techs.find((t) => t.by.length === 1 && t.by[0]!.hero === hero.id && t.by[0]!.needs === hero.techs);
  const tech = next && tables?.techs.find((t) => t.by.length === 1 && t.by[0]!.hero === hero.id && t.by[0]!.needs === next.nth);
  return (
    <section className="hero" style={{ backgroundColor: HEROES[hero.id]!.colour }}>
      <div data-clip className="absolute inset-0 overflow-hidden">
        {painted ? (
          <img src={painted.src} alt="" draggable={false} className="figure" style={{ transform: `translateX(${-100 * HEROES[hero.id]!.face}%)` }} />
        ) : (
          <b className="title initial">{name[0]}</b>
        )}
      </div>
      <Window className="hero-plate px-1.5 pb-0.5">
        <h2 className={`title truncate ${name.length > 7 ? "text-[17px]" : "text-[21px]"} leading-[24px]`}>{name}</h2>
        <p className={hero.hp * 3 < hero.maxHp ? "text-danger" : ""}>
          <span className="soft">HP</span> {hero.hp}/{hero.maxHp}
        </p>
        <p className="flex justify-between text-[17px] leading-[20px]">
          <span>
            <span className="soft">MP</span> {hero.mp}/{hero.maxMp}
          </span>
          <span className="soft">Lv {hero.level}</span>
        </p>
        <p className="mt-0.5 text-[17px] leading-[19px]">
          {!hints ? (
            <>
              <span className="soft">{hero.techs === 0 ? "No techs yet" : `${hero.techs} ${hero.techs === 1 ? "tech" : "techs"} known`}</span>
              {last?.name && <span className="block">{last.name}</span>}
            </>
          ) : next ? (
            <>
              <span className="soft">Next: </span>
              {untold ? `tech ${next.nth}` : (tech?.name ?? `tech ${next.nth}`)}
              <span className="block text-accent">
                {untold ? "with the story" : next.taught ? "taught by Spekkio" : next.points ? `${hero.tp ?? next.points} TP` : "with the story"}
              </span>
            </>
          ) : (
            <span className="text-[rgb(var(--green))]">✓ Knows every tech</span>
          )}
        </p>
      </Window>
    </section>
  );
}
