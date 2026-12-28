import { untested, type BossGuide } from "@mods/hades";

/** The text follows docs/bosses.md, where each tip has its source. */
export const bosses: readonly BossGuide[] = [
  {
    id: "Harpy",
    name: "Megaera",
    biome: "Tartarus",
    maxHp: 4400,
    marks: [0.75, 0.5, 0.25],
    phases: [
      {
        title: "Lunge and whip spin",
        advice: "Dash sideways while she winds up",
        moves: [
          { name: "Lunge", advice: "Dash sideways" },
          { name: "Whip spin", advice: "Back away" },
        ],
      },
      {
        title: "Lightning circles or a beam",
        advice: "Leave the marked ground",
        moves: [
          { name: "Lightning", advice: "Leave the marked ground" },
          { name: "Lunge", advice: "Dash sideways" },
        ],
      },
      {
        title: "Calls helpers",
        advice: "Clear the helpers first",
        moves: [
          { name: "Helpers", advice: "Clear them first" },
          { name: "Lunge", advice: "Dash sideways" },
        ],
      },
      {
        title: "Lightning or beam again",
        advice: "Leave the marked ground",
        moves: [
          { name: "Lightning", advice: "Leave the marked ground" },
          { name: "Lunge", advice: "Dash sideways" },
        ],
      },
    ],
  },
  untested("Harpy2", "Alecto", "Tartarus", 4600, [0.75, 0.5, 0.25]),
  untested("Harpy3", "Tisiphone", "Tartarus", 5200, [0.66, 0.33]),
  // No region: the page would name her there to someone who has not met her. The exporter says when she may be named.
  untested("HydraHeadImmortal", "Bone Hydra", "", 6000, [0.66, 0.33]),
  untested("Theseus", "Theseus", "Elysium", 9000, [0.5]),
  untested("Minotaur", "Asterius", "Elysium", 14000, [0.5, 0.2]),
];
