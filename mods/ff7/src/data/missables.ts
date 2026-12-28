// Things that close for good, by story progress. Translated from Missables.java in ff7-recomp-android (GPL-3.0).
// Its sources: FF7 Ultima's Game Moment list, the almarsguides and jegged missable lists, ff7tk's item conditions.
// Shortened to fit the panel. Never says why.
export interface Stretch {
  /** Story progress from (inclusive) and to (exclusive). */
  from: number;
  to: number;
  before: string;
  things: { what: string; where: string }[];
}

export const MISSABLES: Stretch[] = [
  {
    from: 260,
    to: 332,
    before: "Before you leave the Shinra Building",
    things: [
      { what: "Elemental materia", where: "62nd floor, after the password puzzle" },
      { what: "Coupons A, B and C", where: "63rd floor; trade them in on the same floor" },
      { what: "Enemy Skill materia", where: "in the lab upstairs" },
    ],
  },
  { from: 403, to: 409, before: "Before you leave Junon", things: [{ what: "Parade and send-off prizes", where: "one try each" }] },
  {
    from: 409,
    to: 422,
    before: "Before you leave the ship",
    things: [{ what: "Ifrit materia", where: "in the engine room, right after the fight; take it before you leave the room" }],
  },
  { from: 463, to: 469, before: "Before the race at the Gold Saucer", things: [{ what: "Ramuh materia", where: "jockeys' waiting room, Chocobo Square" }] },
  { from: 502, to: 523, before: "Before you leave Cosmo Canyon", things: [{ what: "Added Effect materia", where: "in the cave below the canyon" }] },
  {
    from: 604,
    to: 630,
    before: "Before you leave the Temple of the Ancients",
    things: [
      { what: "Bahamut materia", where: "guarded deep inside" },
      { what: "Morph materia", where: "inside the temple" },
      { what: "Luck Plus", where: "inside the temple" },
      { what: "Princess Guard", where: "inside the temple" },
    ],
  },
  {
    from: 677,
    to: 770,
    before: "On your way north",
    things: [
      { what: "MP Turbo materia", where: "in the crater ahead" },
      { what: "Neo Bahamut materia", where: "in the crater ahead" },
      { what: "Poison Ring", where: "in the crater ahead" },
      { what: "Earth Mallet", where: "dropped by an enemy in the crater" },
    ],
  },
  {
    from: 1102,
    to: 1118,
    before: "Before you leave Mideel",
    things: [
      { what: "Ultima materia", where: "from the event at North Corel" },
      { what: "Huge Materia", where: "at North Corel and at Fort Condor" },
      { what: "Curse Ring", where: "an errand in Mideel" },
    ],
  },
  {
    from: 1250,
    to: 1299,
    before: "Before you leave Junon",
    things: [
      { what: "Battle Trumpet", where: "in the underwater reactor" },
      { what: "Scimitar", where: "in the underwater reactor" },
      { what: "Leviathan Scales", where: "in the underwater reactor" },
      { what: "Huge Materia", where: "aboard the submarine" },
    ],
  },
  { from: 1308, to: 1318, before: "Before you leave the rocket", things: [{ what: "Huge Materia", where: "aboard the rocket" }] },
  {
    from: 1598,
    to: 1610,
    before: "Before you leave Midgar",
    things: [
      { what: "HP Shout, Grow Lance", where: "in the Shinra Building" },
      { what: "Mind Source, Speed Source", where: "in the Shinra Building" },
      { what: "Aegis Armlet, Starlight Phone", where: "along the way" },
      { what: "Max Ray", where: "along the way" },
      { what: "Missing Score", where: "on the stairs, with Barret in the party" },
      { what: "The last Turtle's Paradise flyer", where: "in Midgar" },
    ],
  },
];

export function stretchAt(moment: number): Stretch | undefined {
  return MISSABLES.find((s) => moment >= s.from && moment < s.to);
}
