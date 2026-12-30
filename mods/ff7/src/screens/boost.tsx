import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCommand } from "../companion.ts";
import type { Painting } from "../logic/painting.ts";
import { Backdrop } from "../parts/canvas.tsx";
import { HAND_WIDTH } from "../parts/rail.tsx";
import { SPEEDS, type Boosters, type Key, type Switch } from "../protocol.ts";

/** The boosters of FFNx as buttons. The game side does the switching and says what is on. */
export function BoostScreen({ boosters, painting }: { boosters: Boosters | undefined; painting?: Painting }) {
  return (
    <main className="absolute inset-0">
      <div data-clip className="absolute inset-0 overflow-hidden">
        <Backdrop painting={painting} className="scale-105 blur-sm brightness-50" />
      </div>
      <div className="absolute inset-y-0 left-3 flex items-center" style={{ right: HAND_WIDTH }}>
        <div className="window max-h-full w-full overflow-y-auto px-4 py-3">
          {boosters?.state === "ok" ? (
            <Buttons {...boosters} />
          ) : boosters?.state === "off" ? (
            <Note title="No boosters">
              FFNx, the graphics driver of 7th Heaven, is not there, or this version is not one the companion knows. The rest works as always.
            </Note>
          ) : (
            <Note title="One moment">The game has not said yet what is on.</Note>
          )}
        </div>
      </div>
    </main>
  );
}

const Note = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    <h1 className="text-xl font-bold">{title}</h1>
    <p className="mt-1 text-[17px] leading-tight text-muted">{children}</p>
  </>
);

function Buttons({ speed = 1, on, can }: Boosters) {
  const tell = useCommand();
  const flip = (name: Switch, title: string, text: string) => (
    <Button title={title} text={text} on={on.includes(name)} can={can.includes(name)} tap={() => tell("boost", { name, on: !on.includes(name) })} />
  );
  const press = (what: Key, title: string, text: string) => <Button title={title} text={text} can={can.includes(what)} tap={() => tell("press", { what })} />;
  return (
    <>
      <h1 className="text-xl font-bold leading-none">Speed</h1>
      <div className="mt-2 flex gap-1.5">
        {SPEEDS.map((times) => (
          <button key={times} type="button" aria-pressed={speed === times} onClick={() => tell("speed", { times })} className="choice h-12 flex-1 text-[20px]">
            x{times}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {flip("calm", "No fights", "None at random")}
        {flip("attack", "Auto attack", "They fight alone")}
        {flip("voice", "Voices go on", "Needs a voice mod")}
        {press("film", "Skip film", "While one plays")}
        {press("music", "Music off, on", "In a paused fight")}
        <Reset can={can.includes("reset")} reset={() => tell("press", { what: "reset" })} />
      </div>
      <p className="mt-2 text-[15px] leading-tight text-muted">
        {can.includes("film")
          ? "Speed, fights and attack are as usual after each start of the game."
          : "Skip, music and title screen need the game's window in front."}
      </p>
    </>
  );
}

/** How long the second tap counts, and how soon: a double tap is not an answer. */
const SURE_MS = 4000;
const READ_MS = 500;

function Reset({ can, reset }: { can: boolean; reset: () => void }) {
  const [asked, setAsked] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (!asked) return;
    const wait = setTimeout(() => setAsked(false), SURE_MS);
    return () => clearTimeout(wait);
  }, [asked]);
  const tap = () => {
    if (!asked) since.current = performance.now();
    else if (performance.now() - since.current < READ_MS) return;
    else reset();
    setAsked(!asked);
  };
  return <Button title={asked ? "Tap again" : "Title screen"} text={asked ? "Loses what is not saved" : "Soft reset"} can={can} danger={asked} tap={tap} />;
}

function Button(props: { title: string; text: string; on?: boolean; can: boolean; danger?: boolean; tap: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      disabled={!props.can}
      onClick={props.tap}
      className="choice min-h-[54px] px-3 py-1 text-left disabled:opacity-50"
    >
      <span className={`flex items-baseline justify-between text-[19px] font-bold ${props.danger ? "text-danger" : ""}`}>
        {props.title}
        {props.on && <span className="text-[16px] text-accent">On</span>}
      </span>
      <span className="block text-[15px] leading-tight text-muted">{props.text}</span>
    </button>
  );
}
