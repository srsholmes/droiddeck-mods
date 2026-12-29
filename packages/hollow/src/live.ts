/** A topic's state, or nothing when the mod no longer reads it: what it last said may be old, or from another save. */
export function live<T>(status: { parts: Record<string, string> } | undefined, topic: string, state: T | undefined): T | undefined {
  return status?.parts[topic] === "off" ? undefined : state;
}
