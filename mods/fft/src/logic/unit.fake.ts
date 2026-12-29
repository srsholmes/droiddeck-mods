import type { Unit } from "../protocol.ts";

/** A plain unit for the tests; give what matters. */
export const unit = (u: Partial<Unit> = {}): Unit => ({
  slot: 0,
  who: 0x80,
  job: 0x4c,
  side: "enemy",
  yours: false,
  gender: "male",
  sign: 0,
  level: 10,
  hp: 100,
  maxHp: 100,
  mp: 10,
  maxMp: 10,
  speed: 8,
  ct: 0,
  status: [],
  evade: { body: 0, accessory: 0, right: 0, left: 0, parryRight: 0, parryLeft: 0, parry: false },
  sure: false,
  absorbs: [],
  cancels: [],
  halves: [],
  weak: [],
  wears: [],
  ...u,
});
