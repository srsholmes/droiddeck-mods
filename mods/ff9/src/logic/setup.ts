export const FOLDER = "DroidDeckCompanion";

/** What the page can read from the game's folder while nothing is connected. null: the file is not there. */
export interface Found {
  /** Memoria.ini */
  ini: string | null;
  /** companion.log from the last start */
  log: string | null;
  /** Whether Assembly-CSharp.dll is Memoria's. undefined: not looked at yet. */
  patched?: boolean | undefined;
}

export type Stage =
  | { kind: "waiting" }
  /** Memoria is not installed here. */
  | { kind: "no-memoria" }
  /** Not in Memoria's list. Its launcher adds a new mod by itself, so the player unticked it, or never opened the launcher. */
  | { kind: "tick" }
  /** Steam put the original files back. */
  | { kind: "unpatched" };

/** Folder names under [Mod] FolderNames, as Memoria's launcher writes them: "A", "B". */
export function activeMods(ini: string): string[] {
  let section = "";
  for (const raw of ini.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("[")) section = line.slice(1, line.indexOf("]")).toLowerCase();
    const at = line.indexOf("=");
    if (section === "mod" && at > 0 && line.slice(0, at).trim().toLowerCase() === "foldernames")
      return line
        .slice(at + 1)
        .split(",")
        .map((name) =>
          name
            .trim()
            .replace(/^"|"$/g, "")
            .replace(/[\\/]+$/, ""),
        )
        .filter(Boolean);
  }
  return [];
}

export function stage(found: Found | null): Stage {
  if (!found) return { kind: "waiting" };
  if (found.ini === null) return { kind: "no-memoria" };
  if (!activeMods(found.ini).some((m) => m.toLowerCase() === FOLDER.toLowerCase())) return { kind: "tick" };
  return found.patched === false ? { kind: "unpatched" } : { kind: "waiting" };
}

export interface LastStart {
  /** "2026-12-28 10:00:01" */
  at: string;
  /** 1 loader ran, 2 companion loaded, 3 looked for DroidDeck, 4 sent data. */
  reached: number;
  /** The line that says why it stopped or could not connect. */
  problem?: string;
}

/** The game side's own log, so a failed start explains itself. */
export function lastStart(log: string | null): LastStart | null {
  const lines = (log ?? "").split(/\r?\n/).flatMap((l) => /^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) (.*)$/.exec(l) ?? []);
  const rows: { at: string; text: string }[] = [];
  for (let i = 0; i + 2 < lines.length; i += 3) rows.push({ at: lines[i + 1]!, text: lines[i + 2]! });
  if (!rows[0]) return null;
  const reached = Math.max(0, ...rows.map((r) => Number(/^(\d)\/4 /.exec(r.text)?.[1] ?? 0)));
  const problem = rows.filter((r) => /^(stopped|cannot|error|.* is off:|.*MISSING)/.test(r.text)).pop()?.text;
  return { at: rows[0].at, reached, ...(problem && { problem }) };
}
