import { usePicture } from "../art/library.ts";
import { lowHealth } from "../logic/advice.ts";
import { minutes, nextUp } from "../logic/clock.ts";
import type { Me, Time } from "../protocol.ts";
import { places } from "../settings.ts";
import { COLOUR, LABEL, share } from "./badge.tsx";

/** For the pages without the clock and the meters: what the game does not show above has to be on every one of them. */
export function Strip({ me, time }: { me: Me; time: Time }) {
  const hidden = places.useHiddenAbove();
  if (!hidden.length) return null;
  return (
    <header className="-mb-2 flex shrink-0 items-center gap-2 px-3 pt-1.5 text-[19px] font-bold leading-none">
      {hidden.includes("meters") && (
        <>
          <Small kind="health" value={me.health} low={lowHealth(me)} />
          <Small kind="hunger" value={me.hunger} low={share(me.hunger, me.maxHunger) <= 0.2} />
          <Small kind="sanity" value={me.sanity} low={share(me.sanity, me.maxSanity) <= 0.25} />
        </>
      )}
      {hidden.includes("clock") && <SmallClock time={time} />}
    </header>
  );
}

function Small({ kind, value, low }: { kind: keyof typeof COLOUR; value: number | undefined; low: boolean }) {
  const icon = usePicture(kind, "icon");
  return (
    <span
      role="img"
      aria-label={`${LABEL[kind]} ${value ?? "unknown"}`}
      className={`plate flex h-8 min-w-[74px] portrait:min-w-[66px] items-center gap-1.5 px-1.5 ${low ? "text-[#ff8a6a]" : ""}`}
    >
      <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: COLOUR[kind] }}>
        {icon && <img src={icon} alt="" className="h-[18px] w-[18px] object-contain" />}
      </span>
      {value ?? "?"}
    </span>
  );
}

const PHASE = { day: "Day", dusk: "Dusk", night: "Night" } as const;

function SmallClock({ time }: { time: Time }) {
  const next = nextUp(time);
  const under = time.place === "caves" || time.place === "ruins";
  return (
    <span aria-label="Clock" role="group" className="plate ml-auto flex h-8 min-w-0 items-center gap-2 whitespace-nowrap px-2 portrait:gap-1.5 portrait:px-1.5">
      {!under && time.phase && <i className="h-4 w-4 rounded-full border-2 border-black" style={{ background: `var(--${time.phase})` }} />}
      Day {time.day ?? "?"}
      <span className="text-[16px] font-normal text-muted">
        {next ? (
          <>
            <span className="portrait:hidden">{next.label} </span>
            {minutes(next.seconds)}
          </>
        ) : !under && time.phase ? (
          PHASE[time.phase]
        ) : (
          ""
        )}
      </span>
    </span>
  );
}
