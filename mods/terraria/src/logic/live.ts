import type { Status } from "../protocol.ts";

/**
 * A topic's last message, as long as it is still true: a part that is off leaves its last message behind for good, and the townsfolk
 * and bosses of a single player world are still there after joining a server.
 */
export function live<T>(part: string, last: T | undefined, status: Status | undefined): T | undefined {
  if (status?.parts[part] === "off") return undefined;
  if (status?.multiplayer && (part === "town" || part === "bosses")) return undefined;
  return last;
}
