import { untested, type BossGuide } from "@mods/hades-shared";

/** Health and phases come from the game's scripts; the tips are our reading of them. */
export const bosses: readonly BossGuide[] = [
  {
    id: "Hecate",
    name: "Hecate",
    biome: "F",
    maxHp: 6050,
    marks: [0.66, 0.33],
    phases: [
      {
        title: "Torches and copies",
        advice: "The real one shows damage numbers",
        moves: [
          { name: "Torch swing", advice: "Dash behind her" },
          { name: "Copies", advice: "Real one shows damage" },
        ],
      },
      {
        title: "Shielded, then ring of fire",
        advice: "Kill what she summons first",
        moves: [
          { name: "Shield", advice: "Kill her summons" },
          { name: "Ring of fire", advice: "Step back" },
          { name: "Copies", advice: "Real one shows damage" },
        ],
      },
      {
        title: "Shielded, sheep spell",
        advice: "Keep dashing until it fades",
        moves: [
          { name: "Shield", advice: "Kill her summons" },
          { name: "Sheep spell", advice: "Keep dashing" },
          { name: "Ring of fire", advice: "Step back" },
        ],
      },
    ],
  },
  untested("Scylla", "Scylla", "G", 19950, [0.5]), // one bar for her and her band
  untested("InfestedCerberus", "Cerberus", "H", 21500, [0.5]),
  untested("Chronos", "Chronos", "I", 20000, [0.75, 0.5, 0.25]),
  untested("Polyphemus", "Polyphemus", "N", 8400, [0.66, 0.33]),
  untested("Eris", "Eris", "O", 16000, [0.68, 0.36, 0.05]),
  untested("Prometheus", "Prometheus", "P", 33000, [0.66, 0.33]),
  untested("TyphonHead", "Typhon", "Q", 65000, [52500 / 65000, 40000 / 65000, 25000 / 65000]),
];
