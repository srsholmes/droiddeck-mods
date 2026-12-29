/**
 * Bosses in a sensible order. Which are beaten or met comes from the game.
 * Life, defence and tips are OUR OPINION, rough numbers for an ordinary (Classic) world, not something the game says. The page says so too.
 */
export interface Boss {
  id: string;
  name: string;
  /** Picture: Content/Images/NPC_Head_Boss_<head>.xnb. */
  head: number;
  /** The place behind it: Content/Images/MapBG<scene>.xnb. */
  scene: number;
  /** Suggested most life and defence. */
  life: number;
  defense: number;
  /** Only after the Wall of Flesh. */
  hard?: true;
  /** How it is called, then what helps. Shown for bosses already met, or with "Show what is ahead". */
  call: string;
  tips: readonly string[];
}

export const BOSSES: readonly Boss[] = [
  {
    id: "king-slime",
    name: "King Slime",
    head: 7,
    scene: 1,
    life: 120,
    defense: 6,
    call: "Slime Crown, any time",
    tips: ["Keep height: a few platforms above the ground", "Shoot while it lands, move when it leaps"],
  },
  {
    id: "eye",
    name: "Eye of Cthulhu",
    head: 0,
    scene: 26,
    life: 200,
    defense: 10,
    call: "Suspicious Looking Eye, at night",
    tips: ["One long platform to run along", "Start right after dusk: dawn ends the fight"],
  },
  {
    id: "evil",
    name: "Eater of Worlds",
    head: 2,
    scene: 6,
    life: 220,
    defense: 14,
    call: "Worm Food in the corruption, or three shadow orbs",
    tips: ["Weapons that pierce hit many segments", "Clear some open space around you first"],
  },
  {
    id: "queen-bee",
    name: "Queen Bee",
    head: 14,
    scene: 19,
    life: 260,
    defense: 16,
    call: "Abeemination in the jungle, or break a larva in a hive",
    tips: ["Open the hive up before you start", "Something against poison helps"],
  },
  {
    id: "deerclops",
    name: "Deerclops",
    head: 39,
    scene: 12,
    life: 260,
    defense: 16,
    call: "Deer Thing in the snow",
    tips: ["Stay close: it hides from distant shots", "Light the place, the dark hurts"],
  },
  {
    id: "skeletron",
    name: "Skeletron",
    head: 19,
    scene: 5,
    life: 300,
    defense: 19,
    call: "Talk to the old man at the dungeon, at night",
    tips: ["Take the hands off first", "Rows of platforms above the entrance"],
  },
  {
    id: "wall",
    name: "Wall of Flesh",
    head: 22,
    scene: 3,
    life: 400,
    defense: 25,
    call: "Drop a Guide Voodoo Doll into lava in the underworld",
    tips: ["A long flat bridge over the lava", "Beating it makes the world harder for good"],
  },
  {
    id: "queen-slime",
    name: "Queen Slime",
    head: 38,
    scene: 22,
    hard: true,
    life: 400,
    defense: 38,
    call: "Gelatin Crystal in the underground hallow",
    tips: ["Wings make her jumps easy", "Thin platforms, not solid floors"],
  },
  {
    id: "destroyer",
    name: "The Destroyer",
    head: 25,
    scene: 2,
    hard: true,
    life: 400,
    defense: 42,
    call: "Mechanical Worm, at night",
    tips: ["Piercing weapons, many segments at once", "Stay high above the ground"],
  },
  {
    id: "twins",
    name: "The Twins",
    head: 20,
    scene: 26,
    hard: true,
    life: 400,
    defense: 45,
    call: "Mechanical Eye, at night",
    tips: ["Finish one before the other changes", "Long rows of platforms and wings"],
  },
  {
    id: "prime",
    name: "Skeletron Prime",
    head: 18,
    scene: 5,
    hard: true,
    life: 400,
    defense: 48,
    call: "Mechanical Skull, at night",
    tips: ["Go for the head, not the arms", "Start at dusk: dawn makes it deadly"],
  },
  {
    id: "plantera",
    name: "Plantera",
    head: 11,
    scene: 13,
    hard: true,
    life: 440,
    defense: 52,
    call: "Break a pink bulb in the underground jungle",
    tips: ["Dig a large open arena first", "Circle around it, never stand still"],
  },
  {
    id: "golem",
    name: "Golem",
    head: 5,
    scene: 14,
    hard: true,
    life: 480,
    defense: 58,
    call: "Lihzahrd Power Cell at the temple altar",
    tips: ["Clear the traps in the room first", "A few platforms to jump its fists"],
  },
  {
    id: "empress",
    name: "Empress of Light",
    head: 37,
    scene: 8,
    hard: true,
    life: 500,
    defense: 62,
    call: "Free a Prismatic Lacewing in the hallow, at night",
    tips: ["Only at night: by day one hit is enough", "Fast wings matter more than armour"],
  },
  {
    id: "fishron",
    name: "Duke Fishron",
    head: 4,
    scene: 11,
    hard: true,
    life: 500,
    defense: 62,
    call: "Fish in the ocean with a Truffle Worm",
    tips: ["Stay by the ocean, a long platform helps", "Dash across its bubbles, not away"],
  },
  {
    id: "cultist",
    name: "Lunatic Cultist",
    head: 31,
    scene: 5,
    hard: true,
    life: 500,
    defense: 62,
    call: "Beat the cultists at the dungeon entrance",
    tips: ["In the ritual, hit the real one", "Next come four towers: rest first"],
  },
  {
    id: "moon-lord",
    name: "Moon Lord",
    head: 8,
    scene: 31,
    hard: true,
    life: 500,
    defense: 75,
    call: "After the four towers, or a Celestial Sigil",
    tips: ["Close both hands and the head first", "A long platform with room to fly"],
  },
];

/** A crimson world has another boss in the same place. */
export const BRAIN: Boss = {
  id: "evil",
  name: "Brain of Cthulhu",
  head: 23,
  scene: 7,
  life: 220,
  defense: 14,
  call: "Bloody Spine in the crimson, or three crimson hearts",
  tips: ["First the small eyes, then the brain", "Fight in an open room, not a tunnel"],
};
