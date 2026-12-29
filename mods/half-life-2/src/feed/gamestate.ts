import { CACHES } from "../data/caches.ts";

/** The number of the lambda achievement in gamestate.txt. */
const LAMBDA_ID = "86";

/**
 * Which caches the game itself has written down in hl2_complete/gamestate.txt. That is a text file of
 * nested "key" "value" pairs; the caches are bits of one number, decimal or 0x hex.
 * Null when the file does not mention them, which is not the same as none.
 */
export function cachesIn(text: string): string[] | null {
  for (const block of text.matchAll(/\{([^{}]*)\}/g)) {
    const pairs = new Map([...(block[1] ?? "").matchAll(/"([^"]*)"\s+"([^"]*)"/g)].map((m) => [m[1]!.toLowerCase(), m[2]!]));
    if (pairs.get("id") !== LAMBDA_ID) continue;
    if (Number(pairs.get("value")) >= 1) return CACHES.map((c) => c.id);
    const data = pairs.get("data")?.trim() ?? "";
    if (!/^(0x[0-9a-f]+|\d+)$/i.test(data)) return null;
    const bits = BigInt(data);
    return CACHES.filter((_, i) => (bits >> BigInt(i)) & 1n).map((c) => c.id);
  }
  return null;
}
