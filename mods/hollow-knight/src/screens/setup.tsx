import { useLink, useTopic } from "../companion.ts";
import { usePictures } from "../art/pictures.tsx";
import { change, useSettings } from "../settings.ts";
import { Fleur } from "../parts/ornaments.tsx";

const PARTS: Record<string, string> = {
  knight: "Masks and Geo",
  here: "Your place",
  map: "Map",
  charms: "Charms",
  finds: "Found",
  pictures: "Pictures",
};
const STATE = { ok: "working", waiting: "waiting", off: "off" } as const;

/** Two switches, and how far the connection got: one look tells what broke. */
export function SetupScreen() {
  const settings = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const art = useTopic("art");
  const link = useLink();
  const loaded = usePictures()("ui:knight") !== undefined;
  return (
    <div className="fade-list h-full overflow-y-auto px-6 pb-4 pt-5">
      <Switch
        label="Follow me only with Wayward Compass"
        note="The game’s own rule."
        on={settings.compassOnly}
        onClick={() => change({ compassOnly: !settings.compassOnly })}
      />
      <Switch
        label="Hints"
        note="What is left and where, with dots on the map, tips, and your completion."
        on={settings.hints}
        onClick={() => change({ hints: !settings.hints })}
      />
      <Fleur className="mx-auto my-2 w-44" />
      <h2 className="font-display text-xl">Connection</h2>
      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[17px]">
        <Fact name="Game">{hello?.game ? `${hello.game}, ${link === "stale" ? "no signal" : "talking"}` : "nothing heard yet"}</Fact>
        <Fact name="Mod">{hello?.mod ?? "unknown"}</Fact>
        {Object.entries(PARTS).map(([key, name]) => {
          const state = status?.parts[key];
          return (
            <Fact key={key} name={name} bad={state === "off"}>
              {state ? STATE[state] : "unknown"}
              {key === "pictures" && art && ` (${Object.keys(art.pics).length} copied${art.done ? "" : " so far"}, ${loaded ? "shown" : "not shown yet"})`}
            </Fact>
          );
        })}
        {status && (
          <Fact name="Slowest read">
            {status.slowestMs} ms{status.slowestArtMs !== undefined && `, pictures ${status.slowestArtMs} ms`}
          </Fact>
        )}
        {status?.error && (
          <Fact name="Last problem" bad>
            {status.error}
          </Fact>
        )}
      </dl>
      <p className="mt-2 text-base text-muted [overflow-wrap:anywhere]">Log: BepInEx/plugins/DroidDeckHollowKnight/companion.log</p>
    </div>
  );
}

function Switch({ label, note, on, onClick }: { label: string; note: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex min-h-touch w-full items-center gap-4 py-1.5 text-left">
      <span className="flex-1">
        <span className="block text-xl">{label}</span>
        <span className="block text-base text-muted">{note}</span>
      </span>
      <span className={`flex h-7 w-14 shrink-0 items-center rounded-full border border-accent/60 px-1 ${on ? "justify-end bg-accent/40" : "bg-ground/60"}`}>
        <i className={`h-5 w-5 rounded-full ${on ? "bg-ink shadow-[0_0_10px_#fff]" : "bg-muted"}`} />
      </span>
    </button>
  );
}

const Fact = ({ name, bad = false, children }: { name: string; bad?: boolean; children: React.ReactNode }) => (
  <>
    <dt className="text-muted">{name}</dt>
    <dd className={`[overflow-wrap:anywhere] ${bad ? "text-[rgb(255_150_165)]" : ""}`}>{children}</dd>
  </>
);
