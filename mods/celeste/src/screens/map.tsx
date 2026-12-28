import { useState, type ReactNode } from "react";
import { Pic } from "../parts/pics.tsx";
import { useTopic } from "../companion.ts";
import { count, totalKnown, type Berry } from "../logic/berries.ts";
import { tipFor } from "../logic/tip.ts";
import { MapView } from "../parts/map-view.tsx";
import type { Seen } from "../parts/seen.ts";
import type { Chapter, Found, Now } from "../protocol.ts";
import { Ribbon } from "../parts/ribbon.tsx";
import { useSettings } from "../settings.ts";
import { Shape } from "../parts/shapes.tsx";

export function MapScreen(props: {
  chapter: Chapter;
  found: Found | undefined;
  now: Now | undefined;
  seen: Seen;
  /** The game no longer tells where you are. */
  lost: boolean;
  pin: Berry | undefined;
  onUnpin: () => void;
  calm: boolean;
}) {
  const { chapter, found, now, seen, lost, pin, onUnpin, calm } = props;
  const room = useTopic("room");
  const journal = useTopic("journal");
  const settings = useSettings();
  const [far, setFar] = useState(false);
  const [open, setOpen] = useState<string>(); // the room whose tip is open
  const tip = settings.hints && settings.tips && now ? tipFor(room, now.room, now.roomDeaths) : undefined;
  const showing = tip && open === now?.room;
  const berries = count(chapter, found);
  // Without hints not even that there are none here, except on a B-side or C-side: the game says those have none.
  const total = settings.hints || totalKnown(journal, chapter) ? berries.total : undefined;
  const counts = settings.hints ? berries.total > 0 : chapter.side === 0 && total !== 0;
  return (
    <>
      <MapView
        chapter={chapter}
        now={now}
        seen={seen.rooms}
        parts={settings.hints ? undefined : seen.parts}
        whole={settings.hints && settings.whole}
        far={far && !pin}
        pin={pin}
        dim={calm && !far}
      />
      <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Ribbon chapter={chapter} quiet={calm} />
        </div>
        {!pin && (
          <button type="button" className="glass min-h-touch shrink-0 px-4 text-[17px]" onClick={() => setFar(!far)}>
            {far ? "This room" : "All rooms"}
          </button>
        )}
      </div>

      <div className="absolute inset-x-2 bottom-[62px] flex flex-col items-center gap-2">
        {showing && (
          <button type="button" onClick={() => setOpen(undefined)} className="glass w-full max-w-[470px] px-5 py-3 text-left">
            <span className="flex items-baseline justify-between gap-3">
              <strong className="font-display text-[20px] text-accent">{tip.title}</strong>
              <small className="shrink-0 text-[15px] text-muted">Our tip, not the game's</small>
            </span>
            <span className="mt-1 block text-[18px] leading-snug">{tip.text}</span>
          </button>
        )}
        {pin ? (
          <div className="glass flex w-full items-center gap-3 px-4 py-1.5">
            <Pic name="collectables/strawberry" size={34}>
              <Shape name="berry" size={26} className="text-berry" />
            </Pic>
            <p className="min-w-0 flex-1 text-[18px] leading-tight">
              {seen.rooms.has(pin.room) ? "In a room you have been in" : "In a room you have not seen yet"}
            </p>
            <button type="button" className="min-h-touch shrink-0 px-3 font-display text-[18px] text-accent" onClick={onUnpin}>
              Back to me
            </button>
          </div>
        ) : lost ? (
          <p className="glass w-full px-4 py-2.5 text-center text-[17px] leading-tight">Your place cannot be read any more. Setup says why.</p>
        ) : (
          now && (
            <div className="glass flex min-h-touch w-full items-center gap-3 px-3 text-[17px] min-[460px]:gap-4 min-[460px]:px-4 min-[460px]:text-[18px]">
              <Fact label={`${now.roomDeaths} deaths in this room`}>
                <Pic name="collectables/skullblue" size={28}>
                  <Shape name="skull" size={22} />
                </Pic>
                {now.roomDeaths} here
              </Fact>
              <Fact label={`${now.roomMinutes} minutes in this room`} wide={tip !== undefined}>
                <Shape name="clock" size={20} className="text-muted" />
                {now.roomMinutes < 1 ? "just here" : `${now.roomMinutes} min`}
              </Fact>
              {tip && !showing && (
                <button type="button" onClick={() => setOpen(now.room)} className="flex min-h-touch items-center gap-1.5 px-1 text-accent">
                  <Shape name="bulb" size={20} />
                  Stuck?
                </button>
              )}
              <span className="ml-auto flex items-center gap-1.5 font-display text-[20px]">
                {now.golden && (
                  <span role="img" aria-label="You carry the golden berry" className="mr-2">
                    <Pic name="collectables/goldberry" size={34}>
                      <Shape name="berry" size={26} className="text-gold" />
                    </Pic>
                  </span>
                )}
                {counts && (
                  <span
                    role="img"
                    aria-label={`${berries.found}${total === undefined ? "" : ` of ${total}`} strawberries`}
                    className="flex items-center gap-1.5"
                  >
                    <Pic name="collectables/strawberry" size={32}>
                      <Shape name="berry" size={24} className="text-berry" />
                    </Pic>
                    {found ? berries.found : "?"}
                    {total !== undefined && `/${total}`}
                  </span>
                )}
              </span>
            </div>
          )
        )}
      </div>
    </>
  );
}

/** wide: gives way on a narrow page. */
const Fact = ({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) => (
  <span role="img" aria-label={label} className={`items-center gap-1.5 whitespace-nowrap ${wide ? "hidden min-[460px]:flex" : "flex"}`}>
    {children}
  </span>
);
