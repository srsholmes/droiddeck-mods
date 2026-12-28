import { expect, test } from "vitest";
import { tipFor } from "../data/tips.ts";
import type { Battle, Enemy, Fighter } from "../protocol.ts";
import { bestMove, focus, plan } from "./fight.ts";

const enemy = (over: Partial<Enemy>): Enemy => ({
  id: 16,
  name: "Fang",
  level: 5,
  hp: 10,
  maxHp: 10,
  easyKill: false,
  weak: ["Ice"],
  absorbs: [],
  immune: [],
  halves: [],
  lands: [],
  steals: [{ rate: 256, name: "Potion", price: 50 }, { rate: 64 }, { rate: 16 }, { rate: 1 }],
  ...over,
});
const person = (over: Partial<Fighter>): Fighter => ({ id: 1, name: "Vivi", face: "face01", level: 9, spirit: 20, up: true, mp: 20, moves: [], ...over });
const vivi = person({
  moves: [
    { name: "Blizzard", elements: ["Ice"], power: 14, mp: 6 },
    { name: "Blizzara", elements: ["Ice"], power: 29, mp: 12 },
    { name: "Fire", elements: ["Fire"], power: 14, mp: 6 },
  ],
});
const zidane = person({ id: 0, name: "Zidane", thief: { bandit: false, masterThief: false } });
const battle = (over: Partial<Battle>): Battle => ({
  active: true,
  scene: "X",
  canFlee: true,
  alwaysSteal: 0,
  enemies: [enemy({})],
  party: [zidane, vivi],
  ...over,
});

test("the strongest affordable move against a weakness", () => {
  expect(bestMove(battle({}), enemy({}))?.move.name).toBe("Blizzara");
  expect(bestMove(battle({ party: [{ ...vivi, mp: 8 }] }), enemy({}))?.move.name).toBe("Blizzard");
  expect(bestMove(battle({ party: [{ ...vivi, up: false }] }), enemy({}))).toBeUndefined();
  expect(bestMove(battle({}), enemy({ weak: [] }))).toBeUndefined();
});

test("someone who cannot act is never told to", () => {
  const stopped = battle({
    canFlee: false,
    party: [
      { ...zidane, canAct: false },
      { ...vivi, canAct: false },
    ],
  });
  expect(plan(stopped, enemy({}))).toMatchObject({ thief: undefined, move: undefined, hero: null });
  expect(plan({ ...stopped, party: [{ ...zidane, canAct: false }, vivi] }, enemy({})).hero).toBe("move");
});

test("never suggests what the guide warns about", () => {
  expect(bestMove(battle({}), enemy({ weak: ["Fire", "Holy"] }), tipFor("BSC_IF_E034")!.avoid)).toBeUndefined();
});

test("bosses lead with the steal, others with the weakness", () => {
  expect(plan(battle({ canFlee: false }), enemy({})).hero).toBe("steal");
  expect(plan(battle({}), enemy({})).hero).toBe("move");
  expect(plan(battle({ party: [vivi], canFlee: false }), enemy({ weak: [] })).hero).toBeNull();
});

test("shows the enemy worth stealing from until another is tapped", () => {
  const rich = enemy({ id: 32, steals: [{ rate: 256, name: "Elixir", price: 9000 }] });
  const b = battle({ enemies: [enemy({}), rich] });
  expect(focus(b, null)?.id).toBe(32);
  expect(focus(b, 16)?.id).toBe(16);
  expect(focus(b, 64)?.id).toBe(32);
  expect(focus(battle({ enemies: [] }), null)).toBeUndefined();
});
