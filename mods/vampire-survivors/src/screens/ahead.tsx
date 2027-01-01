import { type Ahead, clock, countdown } from "../logic/chests.ts";
import type { Run } from "../logic/gear.ts";
import { Chest } from "../parts/icon.tsx";
import { Strip } from "../parts/strip.tsx";

export function AheadScreen({ run, ahead }: { run: Run; ahead?: Ahead }) {
  const next = ahead?.next;
  const big = !next ? undefined : next.now ? "Now" : next.inSeconds !== undefined ? countdown(next.inSeconds) : clock(next.at * 60);
  return (
    <>
      <Strip run={run} />
      <section className="window hero flex min-h-[96px] shrink-0 items-center gap-3 px-2">
        <Chest box={72} dim={!next} open={next?.now || (next?.inSeconds ?? 99) < 15} />
        <span className="min-w-0">
          {big && <b className="block text-[44px] leading-none">{big}</b>}
          <span className="block text-[17px] leading-tight">
            {!ahead
              ? "This stage's plan is not known"
              : !next
                ? "No more chests planned that can evolve a weapon"
                : next.now
                  ? `The ${clock(next.at * 60)} boss ${next.maybe ? "may have" : "has"} a chest that can evolve`
                  : next.maybe
                    ? `A chest that can evolve a weapon may drop at ${clock(next.at * 60)}`
                    : `Chest at ${clock(next.at * 60)} can evolve a weapon`}
          </span>
          {next?.sure !== undefined && (
            <span className="block text-[15px] leading-tight text-muted">
              {next.maybe ? "For" : "Next for"} sure at {clock(next.sure * 60)}
            </span>
          )}
        </span>
      </section>
      <ol className="window scroll min-h-0 flex-1 overflow-y-auto px-2">
        {ahead?.coming.map((m) => (
          <li
            key={m.at}
            className={`flex min-h-[40px] items-center gap-3 text-[17px] ${m.at === next?.at ? "row-next text-accent" : m.evolves ? "" : "text-muted"}`}
          >
            <b className="w-[52px] shrink-0 text-right">{clock(m.at * 60)}</b>
            <span className="w-8 shrink-0">{m.evolves !== undefined && <Chest box={30} dim={!m.evolves} />}</span>
            <span className="leading-tight">
              {[
                m.evolves === undefined ? "" : `${m.maybe ? "maybe a chest" : "chest"}, ${m.evolves ? "can evolve" : "no evolution"}`,
                ...m.events.map((e) => e.toLowerCase()),
              ]
                .filter(Boolean)
                .join("; ")}
            </span>
          </li>
        ))}
        {!ahead?.coming.length && (
          <li className="py-3 text-[17px] text-muted">
            {ahead ? "Nothing more is planned here." : "Chests and swarms of the stage show up here during a run."}
          </li>
        )}
      </ol>
    </>
  );
}
