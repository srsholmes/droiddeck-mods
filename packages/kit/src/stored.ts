/** Everything here may fail (storage full, blocked, or holding something odd), and the page must work without it. */

/** Turns what was stored into what the page expects, or undefined when it cannot be used. */
export type Check<T> = (value: unknown) => T | undefined;

/**
 * What an earlier start stored under `key`, once `check` has accepted it. Never throws.
 * Text that is not JSON (stored by an older page) reaches `check` as it is.
 * `was`: the key's earlier name. Its value moves to `key` the first time it is found.
 */
export function readStored<T>(key: string, check: Check<T>, { was }: { was?: string } = {}): T | undefined {
  try {
    const text = localStorage.getItem(key);
    if (text !== null) return check(parse(text));
    const old = was === undefined ? null : localStorage.getItem(was);
    if (old === null) return undefined;
    const value = check(parse(old));
    if (value !== undefined) {
      localStorage.setItem(key, JSON.stringify(value));
      localStorage.removeItem(was!);
    }
    return value;
  } catch {
    return undefined;
  }
}

/** Keeps a value for the next start. Never throws; when it cannot be stored, it lasts until the page closes. */
export function writeStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // full or blocked
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
