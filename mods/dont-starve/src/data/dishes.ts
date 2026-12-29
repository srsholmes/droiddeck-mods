/**
 * What goes into each dish of the base game: the conditions of preparedfoods.lua, build 12527201, written out again.
 * `has` counts an ingredient raw or cooked. The highest priority that fits wins; on a tie the pot picks at random.
 */
export interface Pot {
  /** Sum of what the four ingredients count as. */
  tag: (name: string) => number;
  has: (id: string) => boolean;
  /** How many of exactly this ingredient; its cooked form is another one. */
  count: (id: string) => number;
}

export const DISHES: Record<string, { priority: number; fits: (pot: Pot) => boolean }> = {
  butterflymuffin: { priority: 1, fits: (p) => p.count("butterflywings") > 0 && !p.tag("meat") && p.tag("veggie") > 0 },
  frogglebunwich: { priority: 1, fits: (p) => p.has("froglegs") && p.tag("veggie") > 0 },
  taffy: { priority: 10, fits: (p) => p.tag("sweetener") >= 3 && !p.tag("meat") },
  pumpkincookie: { priority: 10, fits: (p) => p.has("pumpkin") && p.tag("sweetener") >= 2 },
  stuffedeggplant: { priority: 1, fits: (p) => p.has("eggplant") && p.tag("veggie") > 1 },
  fishsticks: { priority: 10, fits: (p) => p.tag("fish") > 0 && p.count("twigs") > 0 && p.tag("inedible") <= 1 },
  honeynuggets: { priority: 2, fits: (p) => p.count("honey") > 0 && p.tag("meat") > 0 && p.tag("meat") <= 1.5 && !p.tag("inedible") },
  honeyham: { priority: 2, fits: (p) => p.count("honey") > 0 && p.tag("meat") > 1.5 && !p.tag("inedible") },
  dragonpie: { priority: 1, fits: (p) => p.has("dragonfruit") && !p.tag("meat") },
  kabobs: { priority: 5, fits: (p) => p.tag("meat") > 0 && p.count("twigs") > 0 && p.tag("monster") <= 1 && p.tag("inedible") <= 1 },
  mandrakesoup: { priority: 10, fits: (p) => p.count("mandrake") > 0 },
  baconeggs: { priority: 10, fits: (p) => p.tag("egg") > 1 && p.tag("meat") > 1 && !p.tag("veggie") },
  meatballs: { priority: -1, fits: (p) => p.tag("meat") > 0 && !p.tag("inedible") },
  bonestew: { priority: 0, fits: (p) => p.tag("meat") >= 3 && !p.tag("inedible") },
  perogies: { priority: 5, fits: (p) => p.tag("egg") > 0 && p.tag("meat") > 0 && p.tag("veggie") > 0 && !p.tag("inedible") },
  turkeydinner: { priority: 10, fits: (p) => p.count("drumstick") > 1 && p.tag("meat") > 1 && (p.tag("veggie") > 0 || p.tag("fruit") > 0) },
  ratatouille: { priority: 0, fits: (p) => !p.tag("meat") && p.tag("veggie") > 0 && !p.tag("inedible") },
  jammypreserves: { priority: 0, fits: (p) => p.tag("fruit") > 0 && !p.tag("meat") && !p.tag("veggie") && !p.tag("inedible") },
  fruitmedley: { priority: 0, fits: (p) => p.tag("fruit") >= 3 && !p.tag("meat") && !p.tag("veggie") },
  fishtacos: { priority: 10, fits: (p) => p.tag("fish") > 0 && p.has("corn") },
  waffles: { priority: 10, fits: (p) => p.count("butter") > 0 && p.has("berries") && p.tag("egg") > 0 },
  monsterlasagna: { priority: 10, fits: (p) => p.tag("monster") >= 2 && !p.tag("inedible") },
  powcake: { priority: 10, fits: (p) => p.count("twigs") > 0 && p.count("honey") > 0 && p.has("corn") },
  unagi: { priority: 20, fits: (p) => p.count("cutlichen") > 0 && p.has("eel") },
  wetgoop: { priority: -2, fits: () => true },
};
