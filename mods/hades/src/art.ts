import type { ArtPlan } from "@mods/hades-shared";

const GUI = String.raw`GUI\Screens`;
const REWARD = String.raw`GUI\Icons\RoomReward`;
const RARITIES = ["common", "rare", "epic", "heroic", "legendary", "duo"];
const known = (rarity: string | undefined) => (rarity && RARITIES.includes(rarity.toLowerCase()) ? rarity.toLowerCase() : "common");

/** Enemy id to the character's name in the art. The Hydra has only a small pale card in the Codex, which looks out of place here, so she gets none. */
const PEOPLE: Record<string, string> = { Harpy: "Megaera", Harpy2: "Alecto", Harpy3: "Tisiphone" };
const REGIONS = new Set(["Tartarus", "Asphodel", "Elysium", "Styx"]);

/** Where Hades keeps its pictures: everything is in one package. Names read from its package list. */
export const art: ArtPlan = {
  gui: "Content/Win/Packages/GUI.pkg",
  names: "Content/Game/Animations/GUIAnimations.sjson",
  keep: [
    [/^GUI\\Screens\\BoonIcons\\/, { max: 180, pad: true }],
    // Chaos and the Hammer keep their icons in folders of their own.
    [/^GUI\\Screens\\(Chaos|WeaponIcons)\\/, { max: 180, pad: true }],
    // So do keepsakes and companions, Charon's goods and the weapon aspects.
    [/^GUI\\Screens\\(ShopIcons|WeaponEnchantmentIcons)\\(?!\w+_small$)\w+$/, { max: 180, pad: true }],
    [/^GUI\\Screens\\AwardMenu\\(Legendary\\)?(?!Equipped|Keepsake|Locked|Upgrade|keepsake_backing|missing|\w*[rR]ank_)\w+$/, { max: 180, pad: true }],
    [/^GUI\\Screens\\BoonIconFrames\\(common|rare|epic|heroic|legendary|duo)$/, { max: 222, pad: true }],
    [/^GUI\\Screens\\(BoonSlot1|MainMenuZagStatic)$/, { max: 1100 }],
    [/^GUI\\Screens\\BoonSelectSymbols\\[A-Z][a-z]+2$/, { max: 160, pad: true }],
    [/^GUI\\HUD\\PrimaryBoons\\SlotIcon_/, { max: 150 }],
    [/^GUI\\BiomeMap\\MapFill_/, { max: 1100 }],
    [/^GUI\\HUD\\HealthBar_1upZag$/, { max: 48 }],
    [/^GUI\\HUD\\HealthBar_1upChaos$/, { max: 180, pad: true }],
    [/^GUI\\Icons\\Currency$/, { max: 68 }],
    [/^GUI\\Icons\\RoomReward\\(?!Elite)\w+$/, { max: 256 }],
    [
      /^Portraits\\Portraits_(Zeus|Poseidon|Athena|Aphrodite|Ares|Artemis|Dionysus|Hermes|Demeter|Megaera|Alecto|Tisiphone|Theseus|Minotaur|Hades|Chaos)_01$/,
      { max: 1100 },
    ],
  ],
  frame: (rarity) => `${GUI}\\BoonIconFrames\\${known(rarity)}`,
  iconShare: 150 / 222,
  slot: Object.fromEntries(
    Object.entries({ Melee: "Attack", Secondary: "Secondary", Ranged: "Ranged", Rush: "Dash", Shout: "Wrath" }).map(([slot, file]) => [
      slot,
      `GUI\\HUD\\PrimaryBoons\\SlotIcon_${file}`,
    ]),
  ),
  symbol: (god) => `${GUI}\\BoonSelectSymbols\\${god}2`,
  symbolScale: 1.25,
  rewards: {
    WeaponUpgrade: `${REWARD}\\Hammer_01`,
    StackUpgrade: `${REWARD}\\StackUpgrade_01`,
    RoomRewardMaxHealthDrop: `${REWARD}\\MaxHealthUp_01`,
    RoomRewardMoneyDrop: `${REWARD}\\Money`,
    RoomRewardMetaPointDrop: `${REWARD}\\Darkness`,
    GemDrop: `${REWARD}\\Gems`,
    LockKeyDrop: `${REWARD}\\Key_01`,
    GiftDrop: `${REWARD}\\GiftDrop_01`,
    SuperGemDrop: `${REWARD}\\SuperGems_01`,
    SuperLockKeyDrop: `${REWARD}\\Blood`,
    SuperGiftDrop: `${REWARD}\\GiftDrop_02`,
    // The better kinds, which the House Contractor sells.
    RoomRewardMetaPointDropRunProgress: `${REWARD}\\Darkness_Upgraded`,
    GemDropRunProgress: `${REWARD}\\Gems_Upgraded`,
    LockKeyDropRunProgress: `${REWARD}\\Key_01_Upgraded`,
    GiftDropRunProgress: `${REWARD}\\GiftDrop_01_Upgraded`,
    Shop: `${REWARD}\\Shop`,
    TrialUpgrade: `${REWARD}\\Chaos`,
    Story: `${REWARD}\\Mystery`,
    Rest: `${REWARD}\\PostBoss_01`,
  },
  slab: () => `${GUI}\\BoonSlot1`,
  backdrop: (view, biome) => {
    if (view === "idle") return `${GUI}\\MainMenuZagStatic`;
    return view !== "offer" && view !== "build" && biome && REGIONS.has(biome) ? `GUI\\BiomeMap\\MapFill_${biome}` : undefined;
  },
  life: String.raw`GUI\HUD\HealthBar_1upZag`,
  coin: String.raw`GUI\Icons\Currency`,
  element: () => undefined,
  portrait: (id) => ({ sprites: [new RegExp(`\\\\Portraits_${PEOPLE[id] ?? id}_01$`)] }),
  small: (id) => `Portraits\\Codex\\CodexPortrait_${PEOPLE[id] ?? id}`,
  faces: {
    Zeus: [0.6, 0.15],
    Poseidon: [0.5, 0.42],
    Athena: [0.46, 0.35],
    Aphrodite: [0.5, 0.2],
    Ares: [0.49, 0.18],
    Artemis: [0.55, 0.3],
    Dionysus: [0.44, 0.27],
    Hermes: [0.54, 0.31],
    Demeter: [0.45, 0.17],
    Chaos: [0.52, 0.25],
    Harpy: [0.57, 0.29],
    Harpy2: [0.56, 0.28],
    Harpy3: [0.23, 0.35],
    Theseus: [0.52, 0.19],
    Minotaur: [0.41, 0.28],
    Hades: [0.53, 0.24],
  },
};
