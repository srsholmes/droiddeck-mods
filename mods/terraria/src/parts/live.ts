import { useTopic } from "../companion.ts";
import { live } from "../logic/live.ts";

type Part = "me" | "world" | "bag" | "craft" | "town" | "bosses";
/** A topic, unless its part is off or it is not for this game. */
export const useLive = <P extends Part>(part: P) => live(part, useTopic(part), useTopic("status"));
