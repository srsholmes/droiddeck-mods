// Semantic versions of the companions (semver.org), and what the commits say about the next one.

export type Level = "major" | "minor" | "patch";

const parts = (version: string) => version.split(".").map(Number) as [number, number, number];

export function newest(versions: readonly string[]): string | undefined {
  return versions.reduce<string | undefined>((a, b) => (a === undefined || compare(b, a) > 0 ? b : a), undefined);
}

export function compare(a: string, b: string): number {
  const [x, y] = [parts(a), parts(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/**
 * What a change is for the player, from its commit messages: "feat: ..." is something new, "fix!: ..." or a line
 * "BREAKING CHANGE: ..." is something that no longer works as it did, anything else a patch. A squashed pull request lists its
 * commits as "* feat: ...", which count too.
 */
export function levelOf(messages: readonly string[]): Level {
  let level: Level = "patch";
  for (const line of messages.flatMap((m) => m.split("\n"))) {
    if (/^BREAKING[ -]CHANGE: /.test(line)) return "major";
    const [, type, breaking] = /^(?:\* )?([a-z]+)(?:\([^)]*\))?(!)?: /.exec(line) ?? [];
    if (breaking) return "major";
    if (type === "feat") level = "minor";
  }
  return level;
}

/** The version after `last`. Before 1.0.0 nothing is promised yet, so a breaking change raises the middle number. */
export function next(last: string, level: Level): string {
  const [major, minor, patch] = parts(last);
  if (level === "major" && major > 0) return `${major + 1}.0.0`;
  if (level !== "patch") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}
