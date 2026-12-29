import { PlacePicker } from "@mods/ui";
import { useEffect, useState, type ReactNode } from "react";
import { useLink, useTopic } from "../companion.ts";
import { usePictureCount } from "../art/pictures.tsx";
import { stillAbove } from "../logic/places.ts";
import { change, places, useSettings } from "../settings.ts";

const PARTS: Record<string, string> = { me: "Life and place", world: "World", map: "Map", bag: "Bag", craft: "Crafting", town: "Townsfolk", bosses: "Bosses" };
const LABELS = { map: "Map", health: "Life and mana" };
const STATE = { ok: "working", waiting: "waiting", off: "off" } as const;

/** The hints switch with its two finer ones, what shows where, and how far the connection got: one look tells what broke. */
export function SetupScreen() {
  const settings = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const link = useLink();
  const pictures = usePictureCount();
  return (
    <div className="panel h-full p-1.5">
      <div className="list h-full px-3 pb-4 pt-1.5">
        <Switch
          label="Hints"
          note="The next boss with numbers and tips, what is better than yours to craft, and how to get people to move in."
          on={settings.hints}
          onClick={() => change({ hints: !settings.hints })}
        />
        {settings.hints && (
          <>
            <Switch
              label="Show what is ahead"
              note="Names bosses and people you have not met."
              on={settings.ahead}
              onClick={() => change({ ahead: !settings.ahead })}
            />
            <Switch
              label="Always show the time"
              note="Also without a watch. Not on a server."
              on={settings.clock}
              onClick={() => change({ clock: !settings.clock })}
            />
          </>
        )}
        <Where />
        <h2 className="mt-3 font-display text-xl text-accent">Setup</h2>
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
          <Fact name="Game">{hello ? `${hello.game ?? "unknown version"}, ${link === "stale" ? "no signal" : "talking"}` : "nothing heard yet"}</Fact>
          <Fact name="Companion">{hello?.mod ?? "unknown"}</Fact>
          {Object.entries(PARTS).map(([key, name]) => {
            const hidden = status?.multiplayer && (key === "town" || key === "bosses");
            const state = status?.parts[key];
            return (
              <Fact key={key} name={name} bad={state === "off"}>
                {hidden ? "not on a server" : state ? STATE[state] : "unknown"}
              </Fact>
            );
          })}
          <Fact name="Pictures" bad={!hello?.files || pictures.missing > 0}>
            {hello?.files
              ? `${pictures.loaded} opened${pictures.missing ? `, ${pictures.missing} could not be read` : ""}`
              : "the game’s folder cannot be read"}
          </Fact>
          {status && (
            <Fact name="Slowest read">
              {status.slowestMs} ms{status.slowestMapMs !== undefined && `, map ${status.slowestMapMs} ms`}
            </Fact>
          )}
          {status?.error && (
            <Fact name="Last problem" bad>
              {status.error}
            </Fact>
          )}
          <Fact name="Log">DroidDeckTerraria/companion.log</Fact>
        </dl>
        <p className="mt-2 text-base text-muted">
          {settings.hints ? "Suggested numbers and tips for bosses are our opinion." : "It changes nothing in your world, your bag or your save."}
        </p>
      </div>
    </div>
  );
}

function Where() {
  const above = stillAbove(places.useHiddenAbove(), useTopic("status"));
  return (
    <section className="mt-2">
      <h2 className="font-display text-xl text-accent">Where to show it</h2>
      <p className="mb-2 mt-0.5 text-base text-muted">Bottom hides it on the game’s screen while this page is connected.</p>
      <PlacePicker places={places} labels={LABELS} label="text-[19px]" button={(on) => `panel ${on ? "gold" : ""} font-display text-[17px]`} />
      {above.length > 0 && <Still key={above.join()} map={above.includes("map")} text={above.map((part) => LABELS[part]).join(", ")} />}
    </section>
  );
}

/** Said only after a moment: the game needs one to do it. */
function Still({ text, map }: { text: string; map: boolean }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  return (
    <p className="mt-2 text-base text-accent">
      The game still shows this on top too: {text}.{map && " If you called the map back in the game, choose Both and then Bottom."}
    </p>
  );
}

function Switch({ label, note, on, onClick }: { label: string; note: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex min-h-touch w-full items-center gap-4 py-1.5 text-left">
      <span className="flex-1">
        <span className="block text-[19px]">{label}</span>
        <span className="block text-base text-muted">{note}</span>
      </span>
      <span className={`panel ${on ? "gold" : ""} flex h-8 w-16 shrink-0 items-center px-1.5 ${on ? "justify-end" : ""}`}>
        <i className={`h-5 w-5 rounded ${on ? "bg-white" : "bg-muted/70"} shadow-[0_0_0_2px_#0b0c1e]`} />
      </span>
    </button>
  );
}

const Fact = ({ name, bad = false, children }: { name: string; bad?: boolean; children: ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd className={`[overflow-wrap:anywhere] ${bad ? "text-[#ffb0a4]" : ""}`}>{children}</dd>
  </>
);
