import { Picture } from "@mods/gta-de/react";
import { dollars, type Files, type Group, type Hello, type Stage, type Status, time } from "@mods/gta-de";
import type { ReactNode } from "react";

/** The version of the game the places were worked out with. */
const KNOWN = "1.0.113.21181";
interface Props {
  hello?: Hello;
  stage?: Stage;
  files?: Files;
  status?: Status;
  groups?: Group[];
  switches: { label: string; on: boolean; flip: () => void }[];
}

/** Is it reading the right things, what is shown, and what went wrong. */
export function SetupScreen({ hello, stage, files, status, groups, switches }: Props) {
  const count = (kind: string) => {
    const g = groups?.find((g) => g.kind === kind);
    return g?.found === undefined ? undefined : `${g.found} of ${g.total}`;
  };
  const body = [status?.health, status?.armour].filter((n) => n !== undefined);
  const rows: [string, string | undefined, string][] = [
    ["Money", status?.money === undefined ? undefined : dollars(status.money), "top right in the game"],
    ["Health, armour", body.length ? body.join(", ") : undefined, "beside the money"],
    ["Clock", status?.clock && time(status.clock), "top right in the game"],
    ["Packages", count("packages"), "pause menu, stats"],
    ["Rampages", count("rampages"), "pause menu, stats"],
  ];
  const good = "text-ink";
  const bad = "text-accent";
  const facts: { text: ReactNode; ok: boolean }[] = [];
  if (hello?.build)
    facts.push({
      text: hello.build === KNOWN ? `Game ${hello.build}` : `Game ${hello.build}, made for ${KNOWN}: check the numbers`,
      ok: hello.build === KNOWN,
    });
  if (hello)
    facts.push({ text: hello.missing.length ? `Not found in this game: ${hello.missing.join(", ")}` : "Everything was found", ok: !hello.missing.length });
  if (stage?.at === "stopped" || stage?.at === "unsupported") facts.push({ text: `Reading stopped: ${stage.why ?? "no reason given"}`, ok: false });
  for (const [name, state, why] of [
    ["Map", files?.map, files?.mapWhy],
    ["Pictures", files?.art, files?.artWhy],
  ] as const)
    if (state) facts.push({ text: `${name}: ${state === "waiting" ? "being made" : state}${why ? `, ${why}` : ""}`, ok: state === "ready" });
  if (stage?.slowest !== undefined) facts.push({ text: `Slowest read ${stage.slowest} ms`, ok: stage.slowest < 5 });

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto">
      <Picture name="T_UI_PauseMenu_bg_BC" fit="cover" className="fixed inset-0 h-full w-full brightness-[0.55]" />
      <div className="relative px-4 pb-6 pt-3">
        <h1 className="text-2xl leading-8">Does it match the game?</h1>
        <table className="w-full">
          <tbody>
            {rows.map(([name, value, where]) => (
              <tr key={name} className="h-9 border-b border-[#7d93a655] text-base">
                <th className="text-left font-normal">{name}</th>
                <td className={`whitespace-nowrap px-2 text-lg tabular-nums ${value ? "text-accent" : "text-muted"}`}>{value ?? "no value"}</td>
                <td className="text-right text-sm leading-4 text-muted">{where}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 space-y-2">
          {switches.map((s) => (
            <button
              key={s.label}
              type="button"
              role="switch"
              aria-checked={s.on}
              onClick={s.flip}
              className="flex h-12 w-full items-center justify-between bg-ground px-3 text-left text-base"
            >
              {s.label}
              <span className={`flex h-[30px] w-16 shrink-0 -skew-x-12 p-[3px] ${s.on ? "justify-end bg-accent" : "bg-[#2a3b49]"}`}>
                <span className={`h-full w-7 ${s.on ? "bg-ground" : "bg-muted"}`} />
              </span>
            </button>
          ))}
          <p className="text-sm text-muted">These show where things are, and spoil the search.</p>
        </div>
        <h2 className="mt-3 text-lg">What it found</h2>
        <ul className="text-base">
          {facts.map((f, i) => (
            <li key={i} className={`break-words ${f.ok ? good : bad}`}>
              {f.text}
            </li>
          ))}
          {!facts.length && <li className="text-muted">Nothing yet: start the game first.</li>}
          <li className="text-muted">Log: GTA3DS/log.txt in the game's folder</li>
        </ul>
      </div>
    </div>
  );
}
