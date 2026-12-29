import { usePicture } from "../art/library.ts";
import { lowHealth, nextThing, plainState } from "../logic/advice.ts";
import { moonName, nextUp, minutes, howLong } from "../logic/clock.ts";
import { seasonView } from "../logic/season.ts";
import { Badge, share } from "../parts/badge.tsx";
import { ClockFace } from "../parts/clock-face.tsx";
import { Frame, Thorns } from "../parts/frame.tsx";
import { Lettering } from "../parts/lettering.tsx";
import { Slot } from "../parts/slot.tsx";
import type { Item, Me, Recipe, Time } from "../protocol.ts";
import { places } from "../settings.ts";

const TITLE = { danger: "#ff9273", warn: "#ffd27a", calm: "#f3e7ce" } as const;

export function NowScreen({
  me,
  time,
  items,
  recipes,
  dlc,
  hints,
  onSeason,
}: {
  me: Me;
  time: Time;
  items: readonly Item[];
  recipes: readonly Recipe[];
  dlc: boolean;
  hints: boolean;
  onSeason: () => void;
}) {
  const advice = hints ? nextThing(me, time, items, recipes, dlc) : plainState(me, time, items);
  const next = nextUp(time);
  // How long it lasts is our sum; the game shows only the meter.
  const starving = hints && me.hunger !== undefined && me.hungerPerDay ? (me.hunger / me.hungerPerDay) * 480 : undefined;
  const clock = places.useOnPage("clock");
  const meters = places.useOnPage("meters");
  const alone = !clock && !meters;
  const drift = me.sanityPerMinute ?? 0;
  return (
    <main className="flex h-full min-h-0 flex-col justify-between gap-1 px-3 pt-2">
      <Thorns className={`flex min-h-[94px] items-center gap-3 px-9 pb-3 pt-3 portrait:min-h-[106px] ${alone ? "flex-1" : ""}`}>
        {advice.item && <Slot id={advice.item.id} image={advice.item.image} size={alone ? 84 : 56} />}
        <div className="min-w-0">
          <Lettering text={advice.title} size={alone ? 54 : 45} colour={TITLE[advice.tone]} className="-mb-1" />
          <p className={`leading-tight text-ink ${alone ? "mt-1 text-[21px]" : "text-[17px] portrait:text-[15px]"}`}>{advice.text}</p>
        </div>
      </Thorns>
      <div
        className={`grid min-h-0 items-center gap-3 portrait:content-evenly ${alone ? "py-1" : "flex-1"} ${clock ? (meters ? "grid-cols-[176px_1fr] portrait:grid-cols-[156px_1fr]" : "grid-cols-[204px_1fr] portrait:grid-cols-1") : "portrait:grid-cols-1"}`}
      >
        {clock && (
          <section className={`flex flex-col items-center portrait:order-2 ${meters ? "" : "portrait:mx-auto portrait:w-[205px]"}`} aria-label="Clock">
            <ClockFace time={time} />
            {next ? (
              <Lettering text={`${next.label} ${minutes(next.seconds)}`} size={34} className="mt-1" />
            ) : (
              <span className="inked text-[16px]">{time.place && time.place !== "surface" ? "Always dark here" : ""}</span>
            )}
          </section>
        )}
        <div className="flex min-w-0 flex-col gap-2 portrait:contents">
          {meters && (
            <section className={`flex gap-2 portrait:order-1 ${clock ? "portrait:col-span-2" : ""}`} aria-label="You">
              <Badge kind="health" value={me.health} max={me.maxHealth} full={me.fullHealth} low={lowHealth(me)} />
              <Badge
                kind="hunger"
                value={me.hunger}
                max={me.maxHunger}
                trend={starving === undefined ? undefined : "down"}
                note={starving === undefined ? (me.hunger === 0 ? "Empty" : undefined) : starving < 30 ? "Empty" : `${howLong(starving)} left`}
                low={share(me.hunger, me.maxHunger) <= 0.2}
              />
              <Badge
                kind="sanity"
                value={me.sanity}
                max={me.maxSanity}
                full={me.fullSanity}
                trend={drift < 0 ? "down" : drift > 0 ? "up" : undefined}
                note={me.insane ? "Insane" : undefined}
                low={share(me.sanity, me.maxSanity) <= 0.25}
              />
            </section>
          )}
          <Around me={me} time={time} dlc={dlc} hints={hints} onSeason={onSeason} large={!meters} />
        </div>
      </div>
    </main>
  );
}

/** Without hints: no days left in the season, the moon only while it is up, and the cold only once the game shows it. */
function Around({
  me,
  time,
  dlc,
  hints,
  onSeason,
  large,
}: {
  me: Me;
  time: Time;
  dlc: boolean;
  hints: boolean;
  onSeason: () => void;
  /** The meters are not here, so there is room. */
  large: boolean;
}) {
  const season = seasonView(time, dlc);
  const moon = hints || time.phase === "night" ? moonName(time.moon) : undefined;
  const disc = usePicture("moon_phases", time.moon ?? "new");
  const surface = !time.place || time.place === "surface";
  const warmth =
    me.warmth === undefined
      ? undefined
      : me.warmth < 0
        ? "Freezing"
        : me.warmth <= 5
          ? "Getting cold"
          : !hints
            ? undefined
            : me.warmth < 20
              ? "Cool"
              : "Warm enough";
  const hint = !hints
    ? ""
    : season?.left === undefined
      ? time.seasonFixed
        ? "Seasons stand still"
        : ""
      : `${season.left} ${season.left === 1 ? "day" : "days"} left`;
  return (
    <section className="flex min-w-0 flex-col gap-1 portrait:order-3" aria-label="Around you">
      {hints && season?.next ? (
        <button type="button" onClick={onSeason} className="block text-left">
          <Frame className="flex min-h-touch items-center justify-between" width={11}>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 px-1">
              <Lettering text={season.now} size={32} colour="#ffd98c" />
              <span className="text-[17px]">{hint}</span>
            </span>
            <span className="whitespace-nowrap pr-1 text-[15px] font-bold text-accent">Prepare ›</span>
          </Frame>
        </button>
      ) : (
        <Frame className="flex min-h-touch items-center gap-2 px-1" width={11}>
          {season ? (
            <>
              <Lettering text={season.now} size={32} colour="#ffd98c" />
              {hint && <span className="text-[17px]">{hint}</span>}
            </>
          ) : (
            <Lettering text={time.place === "ruins" ? "In the ruins" : "In the caves"} size={32} />
          )}
        </Frame>
      )}
      <div className={`inked flex flex-wrap items-center justify-between gap-x-3 px-1 ${large ? "gap-y-2 pt-1 text-[20px]" : "text-[16px]"}`}>
        {surface && moon && (
          <span className="flex items-center gap-1">
            {disc && <img src={disc} alt="" className={large ? "h-10 w-10" : "h-7 w-7"} />}
            {moon}
          </span>
        )}
        {warmth && <span className={me.warmth! <= 5 ? "font-bold text-[#9fd8ff]" : ""}>{warmth}</span>}
      </div>
    </section>
  );
}
