import { useGallery } from "../parts/pics.tsx";
import { useTopic } from "../companion.ts";
import { Paper } from "../parts/paper.tsx";
import { change, useSettings } from "../settings.ts";

const PARTS: Record<string, string> = { chapter: "Chapter", found: "What you found", now: "Where you are", room: "Room for tips", journal: "Journal" };
const STATES = { ok: "works", waiting: "waiting for the game", off: "is off" };

/** Switches, and how far the connection got: one look says what to report. */
export function SetupScreen() {
  const settings = useSettings();
  const hello = useTopic("hello");
  const status = useTopic("status");
  const gallery = useGallery();
  const pictures = !hello?.files
    ? "not readable, plain shapes instead"
    : gallery.problem
      ? `problem: ${gallery.problem}`
      : gallery.version
        ? "work"
        : "loading";
  return (
    <div className="h-full p-2 pb-[62px]">
      <Paper className="h-full px-5 py-3">
        <div className="list h-full">
          <Switch
            label="Hints"
            text="Counts the berries you miss, shows their rooms, and large rooms in full"
            on={settings.hints}
            set={(hints) => change({ hints })}
          />
          {settings.hints && (
            <>
              <Switch
                label="Show the whole map"
                text="Also rooms you have not seen, and the names ahead"
                on={settings.whole}
                set={(whole) => change({ whole })}
              />
              <Switch label="Offer tips" text="A quiet button after 12 deaths in one room" on={settings.tips} set={(tips) => change({ tips })} />
            </>
          )}
          <h2 className="mt-3 font-display text-[19px]">Setup</h2>
          <dl className="mt-1 grid grid-cols-[150px_1fr] gap-x-3 gap-y-0.5 text-[16px]">
            <Row name="Game version" value={hello?.game ?? "unknown"} />
            <Row name="Companion" value={hello?.mod ?? "unknown"} />
            <Row name="Pictures, maps" value={pictures} />
            {Object.entries(status?.parts ?? {}).map(([part, state]) => (
              <Row key={part} name={PARTS[part] ?? part} value={STATES[state]} />
            ))}
            <Row name="Slowest read" value={status ? `${status.slowestMs} ms` : "unknown"} />
            {status?.error && <Row name="Last problem" value={status.error} />}
          </dl>
          <p className="mt-2 pb-2 text-[15px] text-paper-muted">The full story is in DroidDeckCeleste/companion.log in the game's folder.</p>
        </div>
      </Paper>
    </div>
  );
}

const Row = ({ name, value }: { name: string; value: string }) => (
  <>
    <dt className="text-paper-muted">{name}</dt>
    <dd className="min-w-0 break-words">{value}</dd>
  </>
);

function Switch({ label, text, on, set }: { label: string; text: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => set(!on)}
      className="flex min-h-[54px] w-full items-center justify-between gap-4 border-b-2 border-dotted border-paper-ink/20 text-left"
    >
      <span>
        <span className="block font-display text-[19px] leading-tight">{label}</span>
        <span className="block text-[16px] leading-tight text-paper-muted">{text}</span>
      </span>
      <span
        className={`flex h-[30px] w-[54px] shrink-0 items-center rounded-full border-[3px] border-paper-ink px-0.5 ${on ? "justify-end bg-[#4aa36a]" : "bg-paper-ink/20"}`}
      >
        <span className="h-[20px] w-[20px] rounded-full border-2 border-paper-ink bg-white" />
      </span>
    </button>
  );
}
