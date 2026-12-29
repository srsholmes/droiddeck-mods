import { useEffect, useRef, useState } from "react";
import { Picture, usePicture } from "../art/pictures.tsx";
import { Said } from "../parts/desk.tsx";
import { Glyph } from "../parts/glyphs.tsx";
import type { Fish } from "../protocol.ts";
import { useSettings } from "../settings.ts";
import { Underline } from "./pursuits.tsx";

const GEAR = { rod: "Rod", pot: "Pot", net: "Net" } as const;

/** The encyclopedia, open at one fish. Below lie the others that were caught; nothing says how many there are. */
export function FishScreen({ list }: { list: Fish[] }) {
  const [picked, setPicked] = useState<string>();
  const [here, setHere] = useState(false);
  const { hints } = useSettings();
  const local = hints ? list.filter((f) => f.here) : [];
  const shown = here && local.length ? local : list;
  const fish = shown.find((f) => f.name === picked) ?? shown.at(-1)!;
  return (
    <section className="flex h-full flex-col gap-1.5">
      <Page fish={fish} />
      <div className="flex h-[58px] shrink-0 items-stretch gap-1.5">
        {local.length > 0 && local.length < list.length && (
          <button
            type="button"
            aria-pressed={here}
            onClick={() => setHere(!here)}
            className={`brass w-[76px] shrink-0 rounded-md text-[15px] font-semibold leading-[1.05] ${here ? "" : "brightness-[.62]"}`}
          >
            These waters
          </button>
        )}
        <Row list={shown} open={fish} onOpen={setPicked} />
      </div>
    </section>
  );
}

function Row({ list, open, onOpen }: { list: Fish[]; open: Fish; onOpen: (name: string) => void }) {
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    row.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [open.name, list.length]);
  return (
    <div className="lies min-w-0 flex-1">
      <ul ref={row} className="paper torn fade-row flex h-full pl-2 pr-6">
        {list.map((f) => (
          <li key={f.name} className="shrink-0">
            <button
              type="button"
              aria-pressed={f === open}
              onClick={() => onOpen(f.name)}
              className="relative flex h-full w-[74px] items-center justify-center"
            >
              {f === open && (
                <svg
                  viewBox="0 0 74 56"
                  className="absolute inset-0 h-full w-full"
                  fill="none"
                  stroke="#a32a1c"
                  strokeWidth="2.600"
                  strokeLinecap="round"
                  aria-hidden
                >
                  <path d="M42 3Q8 2 5 27q-1 24 33 25 32 0 32-26Q69 5 30 5" />
                </svg>
              )}
              <Picture name={f.pic} className="h-[40px] w-[56px] drop-shadow-[0_2px_1px_rgb(60_40_20/.6)]">
                <span data-over className="line-clamp-2 px-2.5 text-[14px] font-semibold leading-none">
                  {f.name}
                </span>
              </Picture>
              <Hidden name={f.name} pic={f.pic} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The name, when the picture stands in for it. */
const Hidden = ({ name, pic }: { name: string; pic: string }) => (usePicture(pic) ? <Said>{name}</Said> : null);

/** Two pages: the fish and what the book tells of it, and the facts. */
function Page({ fish }: { fish: Fish }) {
  const leaf = usePicture("ui:page");
  const style = { backgroundImage: leaf && `url("${leaf}")` };
  return (
    <div className="lies min-h-0 flex-1">
      <article className="book relative flex h-full">
        <div className="relative flex w-1/2 flex-col p-3 pb-3.5 pl-4 pr-5">
          <i className="paper leaf absolute inset-0" style={style} />
          <div className="relative min-h-0 flex-1">
            <Picture icon name={fish.pic} className="absolute inset-0 h-full w-full drop-shadow-[0_7px_5px_rgb(50_32_14/.55)]">
              <span className="absolute inset-0 flex items-center justify-center text-[rgb(var(--faded))]">
                <Glyph name="fish" className="h-24 w-24" />
              </span>
            </Picture>
          </div>
          {fish.text && (
            <p className="fade-list relative max-h-[88px] shrink-0 pb-3 pt-2 font-display text-[17px] leading-[1.15] text-[rgb(var(--line))]">{fish.text}</p>
          )}
        </div>
        <div className="relative flex w-1/2 flex-col p-3 pb-[22px] pl-6 pr-3 text-[rgb(var(--line))]">
          <i className="paper leaf absolute inset-0 -scale-x-100" style={style} />
          <div className="fade-list relative -mt-1 min-h-0 flex-1 pt-1">
            <h2 className="font-display text-[29px] leading-[.98]">{fish.name}</h2>
            <Underline />
            {fish.odd && <p className="text-[17px] font-semibold leading-tight text-[#7a2f5c]">Aberration</p>}
            <dl className="mt-1 space-y-1 text-[18px] leading-tight">
              {fish.zone && <dd className="font-semibold">{fish.zone}</dd>}
              {(fish.water || fish.depth) && (
                <dd className="flex items-center gap-2">
                  <Waves tint={fish.tint} />
                  <span>
                    {fish.water} <span className="whitespace-nowrap tabular-nums">{fish.depth}</span>
                  </span>
                </dd>
              )}
              <dd className="flex flex-wrap gap-x-3.5">
                <Fact glyph="sun" on={fish.day} name="Day" />
                <Fact glyph="moon" on={fish.night} name="Night" />
              </dd>
              {fish.gear.length > 0 && (
                <dd className="flex flex-wrap gap-x-3.5">
                  {fish.gear.map((g) => (
                    <Fact key={g} glyph={g} on name={GEAR[g]} />
                  ))}
                </dd>
              )}
            </dl>
          </div>
          <dl className="relative flex gap-5 border-t border-[#6b4a2a]/60 pt-1.5 leading-none">
            <div>
              <dt className="text-[15px]">Caught</dt>
              <dd className="mt-0.5 text-[24px] font-bold tabular-nums">{fish.count}</dd>
            </div>
            {fish.largest && (
              <div>
                <dt className="flex items-center gap-1 text-[15px]">
                  Largest {fish.trophy && <Glyph name="trophy" className="-my-1 h-5 w-5 text-[#8a5a12]" />}
                </dt>
                <dd className="mt-0.5 whitespace-nowrap text-[24px] font-bold tabular-nums">{fish.largest}</dd>
              </div>
            )}
          </dl>
        </div>
        <i className="gutter pointer-events-none absolute inset-y-1.5 left-1/2 w-9 -translate-x-1/2" />
      </article>
    </div>
  );
}

/** The water it lives in, in the colour the game gives it. */
const Waves = ({ tint = "#5f8f86" }: { tint: string | undefined }) => (
  <svg viewBox="0 0 28 22" className="h-[21px] w-[26px] shrink-0" fill="none" stroke={tint} strokeWidth="3.400" strokeLinejoin="round" aria-hidden>
    <path d="M1 7l5-4 5 4 5-4 5 4 5-4M1 14l5-4 5 4 5-4 5 4 5-4M1 21l5-4 5 4 5-4 5 4 5-4" />
  </svg>
);

const Fact = ({ glyph, on, name }: { glyph: "sun" | "moon" | "rod" | "pot" | "net"; on: boolean; name: string }) =>
  on ? (
    <span className="flex items-center gap-1">
      <Glyph name={glyph} className={`h-[23px] w-[23px] ${glyph === "sun" ? "text-[#b4590f]" : glyph === "moon" ? "text-[#3f5472]" : ""}`} />
      {name}
    </span>
  ) : null;
