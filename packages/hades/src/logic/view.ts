// Chooses the screen by itself, and respects a tapped tab until something new happens.
import { isChoice } from "./doors.ts";
import type { Boss, Context, Doors, Offer, Run } from "../protocol.ts";

/** The latest of each topic that decides which screen fits. */
export interface Moment {
  context?: Context;
  run?: Run;
  doors?: Doors;
  offer?: Offer;
  boss?: Boss;
}

export type View = "offer" | "fight" | "nextBoss" | "doors" | "build" | "run" | "setup" | "idle";
export type Tab = "now" | "build" | "boss" | "setup";

/** The game's own boon list. */
const BOON_LIST_SCREEN = "TraitTrayScreen";
export const SETTLE_MS = 700;

/** What the moment calls for, most urgent first. Without hints nothing announces a boss before the fight. */
export function wantedView(s: Moment, hints = true): View {
  if (!s.run?.active) return "idle";
  if (s.offer?.open) return "offer";
  if (s.boss?.list.length) return "fight";
  if (s.context?.paused || s.context?.screen === BOON_LIST_SCREEN) return "build";
  const exits = s.doors?.exits ?? [];
  if (exits.length && exits.every((e) => e.kind === "boss")) return hints ? "nextBoss" : "run";
  if (exits.some(isChoice)) return "doors";
  return "run";
}

const AT_ONCE: ReadonlySet<View> = new Set<View>(["offer", "fight"]);

export class ViewPicker {
  private shown: View = "idle";
  private wanted: View = "idle";
  private wantedSince = 0;
  private held: Exclude<Tab, "now"> | undefined;
  private room: string | undefined;
  private hints = true;

  /** Call after every message, and again when `settlesAt` has passed. */
  update(s: Moment, now: number, hints = true): View {
    const switched = hints !== this.hints;
    this.hints = hints;
    const wanted = wantedView(s, hints);
    if (wanted !== this.wanted) {
      this.wanted = wanted;
      this.wantedSince = now;
      if (AT_ONCE.has(wanted)) this.held = undefined;
    }
    // From idle there is nothing to flicker away from, and the switch for hints answers at once.
    if (AT_ONCE.has(wanted) || switched || this.shown === "idle" || now - this.wantedSince >= SETTLE_MS) this.shown = wanted;
    if (s.run?.room !== this.room) {
      this.room = s.run?.room;
      this.held = undefined;
    }
    return this.current(s);
  }

  private current(s: Moment): View {
    if (this.held === "build" || this.held === "setup") return this.held;
    if (this.held === "boss" && this.hints) return s.boss?.list.length ? "fight" : "nextBoss";
    return this.shown;
  }

  /** When a waiting change is due, or undefined when nothing is waiting. */
  get settlesAt(): number | undefined {
    return this.shown === this.wanted ? undefined : this.wantedSince + SETTLE_MS;
  }

  get isHeld(): boolean {
    return this.held !== undefined;
  }

  /** Tapping the held tab again, or Now, goes back to automatic. */
  tap(tab: Tab): void {
    this.held = tab === "now" || tab === this.held ? undefined : tab;
  }

  /** The tab to light up. */
  tab(s: Moment): Tab {
    const view = this.current(s);
    if (view === "build" || view === "setup") return view;
    return this.hints && (view === "fight" || view === "nextBoss") ? "boss" : "now";
  }
}
