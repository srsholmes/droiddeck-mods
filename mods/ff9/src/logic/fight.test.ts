import { expect, test } from "vitest";
import { tipFor } from "../data/tips.ts";
import type { Battle, Enemy, Fighter } from "../protocol.ts";
import { bestMove, damage, focus, groups, hold, plan } from "./fight.ts";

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

test("a move whose damage is not known: the strongest affordable one", () => {
  expect(bestMove(battle({}), enemy({}))?.move.name).toBe("Blizzara");
  expect(bestMove(battle({ party: [{ ...vivi, mp: 8 }] }), enemy({}))?.move.name).toBe("Blizzard");
  expect(bestMove(battle({ party: [{ ...vivi, up: false }] }), enemy({}))).toBeUndefined();
  expect(bestMove(battle({}), enemy({ weak: [] }))).toBeUndefined();
});

// The fight on the Thor that suggested Shiva: party and enemy as the game had them.
const serpion = enemy({ name: "Serpion", level: 8, hp: 397, maxHp: 397, defence: 10, magicDefence: 11 });
const blizzard = { name: "Blizzard", elements: ["Ice" as const], power: 14, mp: 6, kind: "spell" as const };
const blizzara = { ...blizzard, name: "Blizzara", power: 29, mp: 12 };
const blizzaga = { ...blizzard, name: "Blizzaga", power: 72, mp: 24 };
const shiva = { name: "Shiva", elements: ["Ice" as const], power: 36, mp: 24, kind: "summon" as const };
const mage = person({ level: 34, mp: 181, magic: 40, ready: true, moves: [blizzard, blizzara, blizzaga] });
const dagger = person({ id: 2, name: "Dagger", level: 32, mp: 184, magic: 38, ready: true, moves: [shiva] });
const knight = person({
  id: 3,
  name: "Steiner",
  mp: 60,
  strength: 40,
  weaponPower: 46,
  ready: true,
  moves: [{ name: "Blizzard Sword", elements: ["Ice"], power: 5, mp: 6, kind: "sword" }],
});
const pick = (party: Fighter[], against: Enemy, over: Partial<Battle> = {}) => bestMove(battle({ party, ...over }), against)?.move.name;

test("damage follows the game's rule", () => {
  expect(damage(mage, blizzara, serpion)).toBe(40 * (29 - 11) * 1.5);
  expect(damage(dagger, shiva, serpion)).toBe(38 * (36 - 11)); // half more for the weakness, a third less for the short show
  expect(damage(knight, knight.moves[0]!, serpion)).toBe(40 * (46 + 5 - 10) * 1.5);
  expect(damage(mage, blizzard, enemy({ magicDefence: 200 }))).toBe(60); // never less than one point of power
  expect(damage(mage, { ...blizzard, kind: undefined }, serpion)).toBeUndefined();
  expect(damage(mage, blizzard, enemy({}))).toBeUndefined();
});

test("the cheapest move that is good enough", () => {
  expect(pick([mage, dagger], serpion)).toBe("Blizzara");
  expect(pick([mage, dagger], { ...serpion, hp: 100 })).toBe("Blizzard");
  expect(pick([mage, dagger], { ...serpion, hp: 3000 })).toBe("Blizzaga");
});

test("in an ordinary fight a summon has to save more than one turn", () => {
  const weak = { ...mage, moves: [blizzard] };
  const small = { ...serpion, hp: 340 }; // two Blizzards, or one Shiva
  expect(pick([weak, dagger], small)).toBe("Blizzard");
  expect(pick([weak, dagger], { ...serpion, hp: 900 })).toBe("Shiva");
  expect(pick([weak, dagger], small, { canFlee: false })).toBe("Shiva");
  expect(pick([dagger], serpion)).toBe("Shiva");
});

test("whoever is ready goes first, when their move is as good", () => {
  const other = { ...mage, id: 6, name: "Eiko" };
  const who = (party: Fighter[]) => bestMove(battle({ party }), serpion)?.who.name;
  expect(who([{ ...mage, ready: false }, other])).toBe("Eiko");
  expect(who([mage, { ...other, ready: false }])).toBe("Vivi");
  expect(who([{ ...mage, ready: false }, dagger])).toBe("Vivi");
});

test("magic swords need Vivi able to act", () => {
  expect(pick([knight, { ...mage, moves: [] }], serpion)).toBe("Blizzard Sword");
  expect(pick([knight, { ...mage, moves: [], canAct: false }], serpion)).toBeUndefined();
  expect(pick([knight], serpion)).toBeUndefined();
});

test("a known good move beats one whose damage is not known", () => {
  const plain = { name: "Ice Brand", elements: ["Ice" as const], power: 0, mp: 0, weapon: true as const };
  expect(pick([{ ...knight, moves: [plain] }, mage], serpion)).toBe("Ice Brand");
  expect(pick([{ ...knight, weaponPower: undefined, moves: [plain] }, mage], serpion)).toBe("Blizzara");
});

test("a halved element counts for half: Steiner with the Ice Brand still has his Attack", () => {
  const robbed = { ...serpion, weak: [], halves: ["Ice" as const], steals: [] };
  const brand = { name: "Attack", elements: ["Ice" as const], power: 0, mp: 0, weapon: true as const };
  const steiner = { ...knight, moves: [brand] };
  expect(damage(steiner, brand, robbed)).toBe((40 * (46 - 10)) / 2);
  expect(plan(battle({ party: [steiner] }), robbed, [], steiner.id)).toMatchObject({ hero: "move", move: { move: brand } });
  expect(bestMove(battle({}), { ...robbed, absorbs: ["Ice"] }, [], steiner)).toBeUndefined();
  // Nothing known about the damage: the one that is not halved, though weaker.
  const strong = { name: "Blizzaga", elements: ["Ice" as const], power: 72, mp: 6 };
  const weaker = { name: "Fire", elements: ["Fire" as const], power: 14, mp: 6 };
  expect(bestMove(battle({}), { ...robbed, weak: ["Ice", "Fire"] }, [], person({ moves: [strong, weaker] }))?.move.name).toBe("Fire");
});

test("a fight without a name has no tip", () => {
  expect(tipFor(undefined)).toBeUndefined();
});

test("keeps the last enemies while the game hides them all", () => {
  const seen = battle({ enemies: [serpion] });
  const empty = battle({ enemies: [], party: [dagger] });
  expect(hold(seen, empty)).toEqual({ ...empty, enemies: [serpion] });
  expect(hold(hold(seen, empty), empty).enemies).toEqual([serpion]);
  expect(hold(seen, battle({ enemies: [enemy({})] })).enemies[0]?.name).toBe("Fang");
  expect(hold(seen, { ...empty, scene: "Y" }).enemies).toEqual([]);
  expect(hold(undefined, empty).enemies).toEqual([]);
});

test("one button for enemies that are the same, numbers once one is robbed", () => {
  const second = { ...serpion, id: 32, hp: 20 };
  const robbed = { ...serpion, id: 64, steals: [{ rate: 256 }] };
  expect(groups([serpion, second])).toEqual([{ ids: [16, 32], name: "Serpion", label: "Serpion" }]);
  expect(groups([serpion, second, robbed, enemy({ id: 128 })]).map((g) => [g.label, g.ids])).toEqual([
    ["Serpion 1", [16, 32]],
    ["Serpion 2", [64]],
    ["Fang", [128]],
  ]);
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

// Whose command menu is open decides what is suggested.
const freya = person({ id: 4, name: "Freya", strength: 38, weaponPower: 42, magic: 20 });
const thief = { ...zidane, strength: 36, weaponPower: 31 };
const team = battle({ enemies: [serpion], party: [thief, mage, knight, dagger, freya] });
const inTurn = (turn: number | undefined, against = serpion, over: Partial<Battle> = {}) => {
  const { hero, move, thief: by } = plan({ ...team, ...over }, against, [], turn);
  return hero === "steal" ? `steal ${by?.name}` : hero && `${move?.who.name} ${move?.move.name}`;
};

test("the suggestion follows the turn", () => {
  expect(inTurn(1)).toBe("Vivi Blizzara");
  expect(inTurn(2)).toBe("Dagger Shiva");
  expect(inTurn(3)).toBe("Steiner Attack"); // beats it in one blow, for free
  expect(inTurn(3, { ...serpion, hp: 2000 })).toBe("Steiner Blizzard Sword");
  expect(inTurn(4)).toBe("Freya Attack");
  expect(inTurn(0)).toBe("steal Zidane");
  expect(inTurn(undefined)).toBe("Steiner Blizzard Sword");
  expect(inTurn(7)).toBe("Steiner Blizzard Sword"); // not in this fight
});

test("somebody else's turn in a boss fight is not about stealing", () => {
  expect(inTurn(4, serpion, { canFlee: false })).toBe("Freya Attack");
  expect(inTurn(0, serpion, { canFlee: false })).toBe("steal Zidane");
  expect(inTurn(undefined, serpion, { canFlee: false })).toBe("steal Zidane");
});

test("a turn is not spent on a hopeless steal, unless it is a boss", () => {
  const rare = { ...serpion, steals: [{ rate: 256 }, { rate: 64 }, { rate: 16 }, { rate: 1, name: "Elixir", price: 9000 }] };
  expect(inTurn(0, rare)).toBe("Zidane Attack");
  expect(inTurn(0, rare, { canFlee: false })).toBe("steal Zidane");
  expect(inTurn(0, { ...serpion, steals: [{ rate: 256 }] })).toBe("Zidane Attack");
});

test("without a weakness: a spell only when it is quicker than Attack", () => {
  const plain = { ...serpion, weak: [] };
  expect(damage(mage, blizzara, plain)).toBe(40 * (29 - 11));
  expect(inTurn(1, plain)).toBe("Vivi Blizzara");
  expect(inTurn(1, { ...plain, hp: 60 })).toBe("Vivi Blizzard");
  expect(inTurn(3, plain)).toBe("Steiner Attack");
  expect(plan({ ...team, party: [{ ...mage, strength: 24, weaponPower: 23 }] }, { ...plain, hp: 60 }, [], 1).move?.move.name).toBe("Attack");
});

test("a weapon the enemy absorbs is not suggested, even in that person's turn", () => {
  const brand = { name: "Ice Brand", elements: ["Ice" as const], power: 0, mp: 0, weapon: true as const };
  const cold = { ...serpion, weak: [], absorbs: ["Ice" as const] };
  expect(plan({ ...team, party: [{ ...freya, moves: [brand] }] }, cold, [], 4)).toMatchObject({ hero: null, move: undefined });
});

test("Attack follows the weapon's rule and the row", () => {
  const swing = { name: "Attack", elements: [], power: 0, mp: 0, weapon: true as const };
  const staff = { ...mage, strength: 24, weaponPower: 23, blow: 30 };
  expect(damage(staff, swing, serpion)).toBe(30 * (23 - 10));
  expect(damage({ ...staff, far: true }, swing, serpion)).toBe((30 * (23 - 10)) / 2);
  expect(damage({ ...knight, blow: 1, far: true }, knight.moves[0]!, serpion)).toBe(40 * (46 + 5 - 10) * 1.5); // a magic sword is no plain blow
});

test("a mage in the back row casts against a weakness", () => {
  const staff = { ...mage, strength: 24, weaponPower: 23, blow: 30 };
  const near = plan({ ...team, party: [staff] }, { ...serpion, hp: 380 }, [], 1);
  const back = plan({ ...team, party: [{ ...staff, far: true }] }, { ...serpion, hp: 380 }, [], 1);
  expect([near.move?.move.name, back.move?.move.name]).toEqual(["Attack", "Blizzara"]);
});

// Seen on the Thor: Serpion is weak to Ice, and the page said Ramuh and Fira.
test("of two moves that are as quick, the one that uses the weakness", () => {
  const ramuh = { ...shiva, name: "Ramuh", elements: ["Thunder" as const], power: 40, mp: 22 };
  const fira = { ...blizzara, name: "Fira", elements: ["Fire" as const] };
  const one = (who: Fighter, against = serpion) => plan({ ...team, party: [who] }, against, [], who.id).move?.move.name;
  expect(one({ ...dagger, moves: [ramuh, shiva] })).toBe("Shiva");
  expect(one({ ...mage, moves: [fira, blizzara] })).toBe("Blizzara");
  expect(one({ ...mage, moves: [fira, blizzard] }, { ...serpion, hp: 700 })).toBe("Fira"); // one turn less
  expect(one({ ...dagger, moves: [ramuh, shiva] }, { ...serpion, weak: [] })).toBe("Ramuh");
});

const alone = (who: Fighter, against: Enemy, over: Partial<Battle> = {}) => plan({ ...team, party: [who], ...over }, against, [], who.id);

test("a spell without an element counts when it is the strongest", () => {
  const bio = { name: "Bio", elements: [], power: 42, mp: 18, kind: "spell" as const };
  const caster = { ...mage, moves: [blizzara, bio] };
  expect(alone(caster, { ...serpion, weak: [], hp: 1200 }).move?.move.name).toBe("Bio");
  expect(pick([caster], serpion)).toBe("Blizzara"); // the whole party's advice is about the weakness
});

test("an Attack that heals is only for the undead", () => {
  const healer = { ...dagger, moves: [], strength: 20, weaponPower: 23, healing: true };
  expect(alone(healer, serpion)).toMatchObject({ hero: null, move: undefined });
  expect(alone(healer, { ...serpion, undead: true }).move?.move.name).toBe("Attack");
  expect(alone({ ...healer, moves: [shiva] }, serpion).move?.move.name).toBe("Shiva");
  const cold = { name: "Ice Staff", elements: ["Ice" as const], power: 0, mp: 0, weapon: true as const };
  expect(pick([{ ...healer, moves: [cold] }], serpion)).toBeUndefined();
});

test("an Attack that takes HP gives it to the undead", () => {
  const vampire = { ...dagger, moves: [], strength: 20, weaponPower: 23, drains: true };
  expect(alone(vampire, serpion).move?.move.name).toBe("Attack");
  expect(alone(vampire, { ...serpion, undead: true })).toMatchObject({ hero: null, move: undefined });
});

test("Earth magic misses what flies, also one that is weak to it", () => {
  const fenrir = { ...shiva, name: "Fenrir", elements: ["Earth" as const], power: 42 };
  const eiko = { ...dagger, moves: [fenrir] };
  const bird = { ...serpion, weak: ["Earth" as const] };
  expect(pick([eiko], bird)).toBe("Fenrir");
  expect(pick([eiko], { ...bird, flies: true })).toBeUndefined();
  expect(alone({ ...eiko, strength: 20, weaponPower: 12 }, { ...bird, flies: true }).move?.move.name).toBe("Attack");
  const rock = { name: "Rock", elements: ["Earth" as const], power: 0, mp: 0, weapon: true as const };
  expect(pick([{ ...knight, moves: [rock] }], { ...bird, flies: true })).toBe("Rock"); // only magic misses
});

test("where strong weapons are weak, Attack counts with the turned power and magic swords do not", () => {
  const swing = { name: "Attack", elements: [], power: 0, mp: 0, weapon: true as const };
  const ipsen = { ...knight, weaponPower: 71, reversedPower: 1 };
  expect(damage(ipsen, swing, serpion)).toBe(40);
  expect(damage(ipsen, knight.moves[0]!, serpion)).toBe(40 * (71 + 5 - 10) * 1.5);
  expect(alone({ ...mage, strength: 24, weaponPower: 71, reversedPower: 1 }, { ...serpion, weak: [] }).move?.move.name).toBe("Blizzara");
});

test("friendly monsters are not to be attacked or robbed", () => {
  for (const turn of [undefined, 0, 1, 4]) expect(inTurn(turn, serpion, { friendly: true })).toBeNull();
});

test("LV4 Holy only against a level it can hit", () => {
  const holy = { name: "LV4 Holy", elements: ["Holy" as const], power: 34, mp: 22, levels: 4 };
  const quina = person({ id: 5, name: "Quina", mp: 161, ready: true, moves: [holy] });
  const undead = { ...serpion, weak: ["Fire" as const, "Holy" as const] };
  expect(pick([quina], { ...undead, level: 26 })).toBeUndefined();
  expect(pick([quina], { ...undead, level: 28 })).toBe("LV4 Holy");
  expect(bestMove(battle({ party: [quina] }), { ...undead, level: 26 }, [], quina)?.move.name).toBe("Attack");
});
