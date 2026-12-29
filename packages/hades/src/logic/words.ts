/** "a", "a or b", "a, b or c". */
export const words = (all: string[], last: "and" | "or"): string => (all.length > 1 ? `${all.slice(0, -1).join(", ")} ${last} ${all.at(-1)}` : (all[0] ?? ""));
