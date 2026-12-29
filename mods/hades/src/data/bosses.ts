import { untested, type BossGuide } from "@mods/hades-shared";

/** Health and phases come from the game's scripts; the tips are our reading of them. */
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
  untested("HydraHeadImmortal", "Bone Hydra", "Asphodel", 6000, [0.66, 0.33]),
  untested("Theseus", "Theseus", "Elysium", 9000, [0.5]),
  untested("Minotaur", "Asterius", "Elysium", 14000, [0.5, 0.2]),
  untested("Hades", "Hades", "Styx", 17000, [0.66, 0.33]), // the first of his two bars
];
