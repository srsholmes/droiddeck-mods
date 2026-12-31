// A tiny set of boons for the tests, with made-up names where the real one does not matter.
import { type Advice, type BossGuide, untested } from "../game.ts";
import type { Rules, Run } from "../protocol.ts";
import { Build } from "./rules.ts";

export const rules: Rules = {
  gods: {
    Zeus: { met: true },
    Poseidon: { met: true },
    Apollo: { met: true },
    Hera: { met: true },
    Hestia: { met: true },
    Ares: { met: false },
    Hermes: { met: true },
  },
  traits: {
    ZeusAttack: { name: "Zeus Attack", god: "Zeus", slot: "Melee" },
    ZeusCast: { name: "Zeus Cast", god: "Zeus", slot: "Ranged" },
    SparkCast: { name: "Spark Cast", god: "Hestia", slot: "Ranged" },
    WaveCast: { name: "Wave Cast", god: "Poseidon", slot: "Ranged" },
    WaveAttack: { name: "Wave Attack", god: "Poseidon", slot: "Melee" },
    SunSprint: { name: "Sun Sprint", god: "Apollo", slot: "Rush" },
    AresAttack: { name: "Ares Attack", god: "Ares", slot: "Melee" },
    Storm: { name: "Storm", gods: ["Zeus", "Poseidon"], kind: "duo" },
    Dawn: { name: "Dawn", gods: ["Apollo", "Zeus"], kind: "duo" },
    War: { name: "War", gods: ["Ares", "Zeus"], kind: "duo" },
    Tide: { name: "Tide", god: "Poseidon", kind: "legendary" },
  },
  req: {
    Storm: {
      OneFromEachSet: [
        ["ZeusAttack", "ZeusCast"],
        ["WaveCast", "WaveAttack"],
      ],
    },
    Dawn: { OneFromEachSet: [["ZeusAttack"], ["SunSprint"]] },
    War: { OneFromEachSet: [["ZeusAttack"], ["AresAttack"]] },
    Tide: { TwoOf: ["WaveCast", "WaveAttack", "WaveSprint"] },
  },
};
export const slots = { Melee: "Attack", Ranged: "Cast", Rush: "Sprint" };
export const bosses: BossGuide[] = [
  {
    id: "Witch",
    name: "Witch",
    biome: "F",
    maxHp: 100,
    marks: [0.5],
    phases: [
      { title: "One", advice: "a", moves: [{ name: "Swing", advice: "Dash" }] },
      { title: "Two", advice: "b", moves: [] },
    ],
  },
  untested("Left", "Left", "G", 50, [0.3]),
  untested("Right", "Right", "G", 50, []),
];
export const advice: Advice = {
  ratings: {},
  guides: [
    {
      weaponId: "Staff",
      aspectId: "Plain",
      base: true,
      why: "Because",
      want: ["ZeusAttack", "WaveCast", "SunSprint"],
      goals: ["Storm"],
      hammers: ["Swift"],
      poms: ["WaveCast"],
      avoid: ["Slow"],
    },
  ],
};
export const game = { slots, bosses, advice };

export const run = (held: string[], more: Partial<Run> = {}): Run => ({
  active: true,
  traits: held.map((id) => ({ id })),
  gods: [],
  pins: [],
  eligible: {},
  ...more,
});
export const build = (held: string[], more: Partial<Run> = {}): Build => new Build(rules, run(held, more));
