import { defineProtocol, v } from "@mods/kit";

/** The names the game side sends; see Elements in game-src/mod/BattleReader.cs. */
const element = v.picklist(["Fire", "Ice", "Thunder", "Earth", "Water", "Wind", "Holy", "Shadow"]);
const count = v.pipe(v.number(), v.integer(), v.minValue(0));
/** "shape_colour" of the item's icon, a name in the art sheet items.png after "item". Two digits each, more for some mods' items. */
const icon = v.pipe(v.string(), v.regex(/^\d{2,}_\d{2,}$/));
/** "waiting": not read yet. "off": this game version lacks something it needs, or it failed three times in a row. */
const topicState = v.picklist(["waiting", "ok", "off"]);

/** What can be switched at any time, and again back. "calm": no random fights; "rapid": one after a few steps. */
const switches = ["speed", "assist", "damage", "calm", "rapid", "friendly", "ragtime", "dialog"] as const;
/** What changes the party for good. The game asks before it does one. */
const forGood = ["abilities", "level", "gil"] as const;

const ability = v.object({
  name: v.string(),
  /** Ability points earned so far, and needed. */
  ap: v.number(),
  max: v.number(),
  /** Learned for good: usable without the item. */
  known: v.boolean(),
});

const gear = v.object({
  name: v.string(),
  icon,
  /** 0 weapon, 1 head, 2 wrist, 3 armour, 4 accessory. */
  slot: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(4)),
  /** Only abilities this person can learn. */
  teaches: v.array(ability),
});

const enemy = v.object({
  /** The game's unit bit: 16, 32, 64 or 128. */
  id: v.number(),
  name: v.string(),
  level: count,
  hp: count,
  maxHp: count,
  /** Against blows, and against spells. */
  defence: v.optional(count),
  magicDefence: v.optional(count),
  /** In the air, by nature or with Float: Earth magic misses it. */
  flies: v.optional(v.boolean()),
  /** Undead, by nature or with Zombie. */
  undead: v.optional(v.boolean()),
  /** The game's "Easy Kill" guard, which marks most bosses. */
  easyKill: v.boolean(),
  weak: v.array(element),
  absorbs: v.array(element),
  immune: v.array(element),
  halves: v.array(element),
  /** Ailments it is not immune to, most useful first. */
  lands: v.array(v.string()),
  /** Its Tetra Master card, 0 to 54. Missing when it has none. */
  card: v.optional(count),
  /** Its portrait in faces.png. Only for the few that have one. */
  face: v.optional(v.string()),
  /** Always four, common to rare. An emptied slot keeps its rate and has no name. */
  steals: v.array(
    v.object({
      /** Out of 256. */
      rate: count,
      name: v.optional(v.string()),
      icon: v.optional(icon),
      /** Shop price in gil. */
      price: v.optional(count),
      /** Abilities it would teach someone in the party who does not have them. */
      teaches: v.optional(v.array(v.string())),
    }),
  ),
});

const move = v.object({
  name: v.string(),
  /** Empty for one without an element. */
  elements: v.array(element),
  /** The game's own power number. 0 for a plain weapon hit. */
  power: count,
  /** What it costs this person now. */
  mp: count,
  /** HP it takes from its user, for Darkside. Left out when they have no more than that. Missing for the others. */
  hp: v.optional(count),
  /** Only hits enemies whose level divides by this, for LV4 Holy. Missing for the others. */
  levels: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
  /**
   * How the game works out the damage. "sword": Steiner's magic swords, which also need Vivi able to act.
   * Missing when the move has a rule of its own.
   */
  kind: v.optional(v.picklist(["spell", "summon", "sword"])),
  /** The equipped item's own element, used with Attack. */
  weapon: v.optional(v.literal(true)),
  /** The item that lends it, when it is not learned yet. */
  from: v.optional(v.string()),
  icon: v.optional(icon),
});

const fighter = v.object({
  /** The game's character number: 0 Zidane, 1 Vivi, 2 Dagger, 3 Steiner, 4 Freya, 5 Quina, 6 Eiko, 7 Amarant. */
  id: v.number(),
  name: v.string(),
  face: v.string(),
  level: count,
  spirit: count,
  /** False when knocked out. */
  up: v.boolean(),
  /** False when knocked out, or when an ailment such as Stop, Sleep or Petrify takes their turn away. */
  canAct: v.optional(v.boolean()),
  mp: count,
  strength: v.optional(count),
  magic: v.optional(count),
  weaponPower: v.optional(count),
  /** What Attack counts with instead where strong weapons are weak (Ipsen's Castle). Missing in other fights. */
  reversedPower: v.optional(count),
  /** The Healing Rod or the Healer ability: Attack gives HP to all but the undead. */
  healing: v.optional(v.boolean()),
  /** The Blood Sword: Attack takes HP for its owner, and gives HP to the undead. */
  drains: v.optional(v.boolean()),
  /** What Attack multiplies the weapon's power with: depends on the kind of weapon. */
  blow: v.optional(count),
  /** In the back row with a short weapon: Attack does half. */
  far: v.optional(v.boolean()),
  /** The gauge is full and no command was given yet. */
  ready: v.optional(v.boolean()),
  /** 0 to 255. Missing before the character has a Trance gauge. */
  trance: v.optional(count),
  /** Only for someone with the Steal command. */
  thief: v.optional(v.object({ bandit: v.boolean(), masterThief: v.boolean() })),
  /**
   * Attacks they can use now that have an element or a known "kind". Left out: spells while they are silenced, magic swords
   * while an ailment of either person blocks them, and what also hits the own party.
   */
  moves: v.array(move),
});

/**
 * Everything the game sends, and the only definition of it: the page's types, the fixture checks
 * and the game-side mod all follow this file. Leave a field out when it is unknown; never send 0 or "".
 */
export const protocol = defineProtocol({
  version: 1,
  topics: {
    /** First message on every connection. */
    hello: v.object({
      /** Version of the game-side DLL. */
      mod: v.string(),
      /** Memoria mod folders that are on, highest priority first. */
      mods: v.optional(v.array(v.string())),
    }),
    /** How far the game side got, for the Setup screen. */
    status: v.object({
      /** "other": a card game, an ending, or loading. */
      screen: v.picklist(["title", "field", "world", "battle", "other"]),
      party: topicState,
      battle: topicState,
      art: v.picklist(["ok", "off"]),
      /** The most that reading took from one frame since the game started, and the average in millionths of a second. */
      slowestMs: count,
      averageUs: v.optional(count),
      /** The same for copying pictures, which runs outside fights. Missing before the first one. */
      slowestArtMs: v.optional(count),
      averageArtUs: v.optional(count),
      /** The game's language symbol, "US", "FR" and so on. */
      language: v.optional(v.string()),
      /** The last thing that went wrong, for a bug report. */
      error: v.optional(v.string()),
    }),
    /** Pictures copied from the player's own game into DroidDeckCompanion/art. */
    art: v.object({
      version: count,
      /** Changes when the files were made again; part of their address, so the page never shows an old copy. */
      stamp: v.optional(v.string()),
      /** Files that are complete. Never ask for one that is not listed. */
      ready: v.array(v.string()),
      total: count,
      done: v.boolean(),
      /** Pictures holding a grid of small ones, in the order of names. */
      sheets: v.array(v.object({ file: v.string(), columns: count, rows: count, cellWidth: count, cellHeight: count, names: v.array(v.string()) })),
    }),
    /** The people with you, in the menu's order. */
    party: v.object({
      members: v.array(
        v.object({
          id: v.number(),
          name: v.string(),
          face: v.string(),
          level: count,
          /** False for guests who never learn abilities. */
          learns: v.boolean(),
          gear: v.array(gear),
          /** Up to three owned pieces that would teach something new. */
          spares: v.array(gear),
        }),
      ),
    }),
    battle: v.variant("active", [
      v.object({ active: v.literal(false) }),
      v.object({
        active: v.literal(true),
        /** The game's name of the fight, "BSC_BU_E015". Missing when the game does not say. */
        scene: v.optional(v.string()),
        /** False in boss fights and other forced ones. */
        canFlee: v.boolean(),
        /** One of the friendly monsters on the world map, who want an item and no fight. */
        friendly: v.optional(v.boolean()),
        /** Memoria's StealingAlwaysWorks cheat: 0 off, 1 or 2 the rarest item always comes first. 2 also skips the first roll. */
        alwaysSteal: count,
        enemies: v.array(enemy),
        party: v.array(fighter),
      }),
    ]),
    /** The person whose command menu is open, by character number. Missing while the game asks nobody. */
    turn: v.object({ who: v.optional(v.number()) }),
    /** The boosters of the game and of Memoria: what is on, whoever switched it, and what the game would accept now. */
    boosters: v.object({
      /** "off": this Memoria lacks something they need, or reading them failed three times in a row. */
      state: topicState,
      /** How many times faster "speed" is; set in Memoria.ini. */
      speed: v.optional(count),
      on: v.array(v.picklist([...switches, ...forGood])),
      can: v.array(v.picklist([...switches, ...forGood])),
    }),
  },
  /** The game side knows exactly these, see Boosters.Commands in game-src/mod/Boosters.cs. The order of the fields counts. */
  commands: {
    /** "abilities" can only be switched off this way. */
    boost: v.object({ name: v.picklist([...switches, "abilities"]), on: v.boolean() }),
    /** Opens the game's own question on the top screen; nothing changes before the player says yes there. */
    ask: v.object({ name: v.picklist(forGood) }),
  },
});

type Topics = (typeof protocol)["topics"];
export type Art = v.InferOutput<Topics["art"]>;
export type Status = v.InferOutput<Topics["status"]>;
export type Member = v.InferOutput<Topics["party"]>["members"][number];
export type Gear = Member["gear"][number];
export type Battle = Extract<v.InferOutput<Topics["battle"]>, { active: true }>;
export type Enemy = Battle["enemies"][number];
export type Fighter = Battle["party"][number];
export type Boosters = v.InferOutput<Topics["boosters"]>;
export type Switch = v.InferOutput<(typeof protocol)["commands"]["boost"]>["name"];
export type Element = v.InferOutput<typeof element>;
