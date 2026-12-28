import type { ReactNode } from "react";
import { useLink, useTopic } from "../companion.ts";
import { usePictureCount } from "../art/pictures.tsx";
import { change, useSettings } from "../settings.ts";

const PARTS: Record<string, string> = { me: "Life and place", world: "World", map: "Map", bag: "Bag", craft: "Crafting", town: "Townsfolk", bosses: "Bosses" };
const STATE = { ok: "working", waiting: "waiting", off: "off" } as const;

/** The hints switch with its two finer ones, and how far the connection got: one look tells what broke. */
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
        <h2 className="mt-2 font-display text-xl text-accent">Setup</h2>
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
          {settings.hints ? "Suggested numbers and tips for bosses are our opinion." : "It only reads. Nothing in your world changes."}
        </p>
      </div>
    </div>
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
