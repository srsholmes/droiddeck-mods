import type { ReactNode } from "react";
import { useCommand, useTopic } from "../companion.ts";
import { Backdrop, Stone } from "../parts/index.tsx";
import type { Boosters, Switch } from "../protocol.ts";

/** The game's own boosters and Memoria's, as buttons. The game does the switching and says what is on. */
export function BoostersScreen() {
  const boosters = useTopic("boosters");
  return (
    <main className="relative isolate flex h-full flex-col gap-2 overflow-y-auto p-2">
      <Backdrop who={0} dim={0.5} />
      {boosters?.state === "ok" ? <Buttons {...boosters} /> : <Missing off={boosters?.state === "off"} />}
    </main>
  );
}

function Missing({ off }: { off: boolean }) {
  return (
    <Stone className="m-auto w-[380px]">
      <div className="px-6 py-4 text-center">
        <h1 className="font-display text-[25px]">{off ? "No boosters" : "One moment"}</h1>
        <p className="mt-2 text-[19px] font-medium text-muted">
          {off ? "This version of Memoria does them another way. Setup says what is missing." : "The game has not said yet what is on."}
        </p>
      </div>
    </Stone>
  );
}

function Buttons({ on, can, speed }: Boosters) {
  const tell = useCommand();
  const flip = (name: Switch, title: string, text: string) => (
    <Flip title={title} text={text} on={on.includes(name)} can={can.includes(name)} tap={() => tell("boost", { name, on: !on.includes(name) })} />
  );
  const ask = (name: "level" | "gil" | "abilities", title: string, text: string) => (
    <Flip title={title} text={text} on={false} can={can.includes(name)} tap={() => tell("ask", { name })} />
  );
  return (
    <>
      <Note>
        {can.length === 0
          ? "Not possible now: load your game, or wait for the film to end."
          : "All off when the game starts. Tap one to switch it in the game."}
      </Note>
      <div className="grid shrink-0 grid-cols-2 gap-1.5">
        {flip("speed", `Speed x${speed ?? 3}`, "The whole game runs faster")}
        {flip("assist", "Battle help", "HP, MP, ATB and Trance full")}
        {flip("damage", "9999 damage", "Every hit of your party")}
        {flip("calm", "No random fights", "In the field and on the map")}
        {flip("rapid", "Constant fights", "One after a few steps")}
        {flip("friendly", "Friendly only", "Only the friendly monsters")}
        {flip("ragtime", "Ragtime only", "Only the Ragtime Mouse")}
        {flip("dialog", "Quick talk", can.includes("dialog") || can.length === 0 ? "Conversations go on alone" : "Off: TurboDialog setting")}
      </div>
      <Note>
        <b className="text-accent">These stay in your save.</b> The game asks first, on the top screen. Abilities and levels also unlock Steam achievements.
      </Note>
      <div className="grid shrink-0 grid-cols-3 gap-1.5">
        {on.includes("abilities") ? flip("abilities", "Abilities", "Tap to end it") : ask("abilities", "Abilities", "Learn them all")}
        {ask("level", "Level 99", "Everyone")}
        {ask("gil", "Gil", "9,999,999")}
      </div>
    </>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="shade shrink-0 px-1 text-[17px] font-medium">{children}</p>;

function Flip(props: { title: string; text: string; on: boolean; can: boolean; tap: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.on}
      disabled={!props.can}
      onClick={props.tap}
      className="pick min-h-[54px] px-3 py-1 text-left disabled:opacity-50"
    >
      <span className="flex items-baseline justify-between text-[20px]">
        {props.title}
        {props.on && <span className="text-[17px] text-accent">On</span>}
      </span>
      <span className="block text-[16px] font-medium leading-tight">{props.text}</span>
    </button>
  );
}
