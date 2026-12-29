import type { ArtPlan } from "@mods/hades-shared";

const PACKAGES = "Content/Packages/1080p";
const GUI = String.raw`GUI\Screens`;
const RESOURCES = String.raw`Items\Resources`;
const RARITIES = ["common", "rare", "epic", "heroic", "legendary", "duo"];
const known = (rarity: string | undefined) => (rarity && RARITIES.includes(rarity.toLowerCase()) ? rarity.toLowerCase() : "common");
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Enemy id to the character's name in the art. */
const PEOPLE: Record<string, string> = { InfestedCerberus: "Cerberus", TyphonHead: "Typhon" };
const SURFACE = new Set(["N", "O", "P", "Q"]);

/** Where Hades II keeps its pictures: names read from its package lists, build 25481925. */
export const art: ArtPlan = {
  gui: `${PACKAGES}/GUI.pkg`,
  names: "Content/Game/Animations/GUI_Boons_VFX.sjson",
  keep: [
    [/^GUI\\Screens\\BoonIcons\\/, { max: 180, pad: true }],
    // Keepsakes, Charon's goods and animal companions keep their icons in folders of their own.
    [/^GUI\\Screens\\(AwardMenu\\Keepsake|ShopIcons\\Shop)_\d+$/, { max: 180, pad: true }],
    [/^GUI\\Screens\\FamiliarIcons\\familiars_[a-z]+_\d+$/, { max: 180, pad: true }],
    [/^GUI\\Screens\\BoonIconFrames\\(common|rare|epic|heroic|legendary|duo)$/, { max: 240, pad: true }],
    [/^GUI\\HUD\\PrimaryBoons\\SlotIcon_/, { max: 170 }],
    [/^GUI\\Screens\\BoonSelectSymbols\\[A-Z][a-z]+$/, { max: 420, pad: true }],
    [/^GUI\\Screens\\BoonSelect\\BoonSlot_/, { max: 1113 }],
    [/^GUI\\Screens\\VictoryScreen(Underworld|Surface)\\VictoryScreen/, { max: 1600 }],
    [/^GUI\\HUD\\HealthBar_1upMel$/, { max: 96 }],
    [/^GUI\\Icons\\(Currency_Big|Element_(Air|Fire|Water|Earth|Aether))$/, { max: 128 }],
    [/^Items\\Loot\\((Boon\\)?\w+_Preview|WeaponUpgrade|StackUpgrade|MaxManaDrop|PreviewOnly\\(Shop|Story|ChaosGate))$/, { max: 420 }],
    [
      /^Items\\Loot\\(PreviewOnly\\ClockworkCountdown\d|TalentDrop(Minor)?\\TalentDrop(Minor)?0001|EmptyMaxHealth|ArmorBoost|HealthItem01|PomSlice)$/,
      { max: 420 },
    ],
    [/^Items\\Loot\\(ElementalEssence|Essence(Air|Earth|Fire|Water))$/, { max: 420 }],
    [
      /^Items\\Resources\\(Common\\(MetaCurrency|MetaCardPointsCommon|MemPointsCommon)|Other\\(GiftDrop|GemPoints|Mixer5Common)|Boss\\Mixer[A-Z]Boss)$/,
      { max: 420 },
    ],
    [/^Portraits\\Codex\\CodexPortrait_\w+$/, { max: 500 }],
  ],
  frame: (rarity) => `${GUI}\\BoonIconFrames\\${known(rarity)}`,
  iconShare: 90 / 114,
  slot: Object.fromEntries(
    Object.entries({ Melee: "Attack", Secondary: "Secondary", Ranged: "Ranged", Rush: "Dash", Mana: "Wrath" }).map(([slot, file]) => [
      slot,
      `GUI\\HUD\\PrimaryBoons\\SlotIcon_${file}`,
    ]),
  ),
  symbol: (god) => `${GUI}\\BoonSelectSymbols\\${god}`,
  symbolScale: 3.2,
  rewards: {
    WeaponUpgrade: String.raw`Items\Loot\WeaponUpgrade_Preview`,
    StackUpgrade: `${GUI}\\BoonSelectSymbols\\Pom`,
    StackUpgradeTriple: `${GUI}\\BoonSelectSymbols\\Pom`,
    MaxHealthDrop: String.raw`Items\Loot\MaxHealthDrop_Preview`,
    MaxHealthDropBig: String.raw`Items\Loot\MaxHealthDrop_Preview`,
    MaxManaDropBig: String.raw`Items\Loot\MaxManaDrop_Preview`,
    RoomMoneyBigDrop: String.raw`Items\Loot\MoneyDrop_Preview`,
    RoomMoneyTripleDrop: String.raw`Items\Loot\MoneyDrop_Preview`,
    MaxManaDrop: String.raw`Items\Loot\MaxManaDrop_Preview`,
    RoomMoneyDrop: String.raw`Items\Loot\MoneyDrop_Preview`,
    SpellDrop: String.raw`Items\Loot\SpellDrop_Preview`,
    HermesUpgrade: String.raw`Items\Loot\Boon\HermesUpgrade_Preview`,
    Shop: String.raw`Items\Loot\PreviewOnly\Shop`,
    Story: String.raw`Items\Loot\PreviewOnly\Story`,
    TrialUpgrade: String.raw`Items\Loot\PreviewOnly\ChaosGate`,
    MaxHealthDropSmall: String.raw`Items\Loot\MaxHealthDrop_Preview`,
    EmptyMaxHealthSmallDrop: String.raw`Items\Loot\EmptyMaxHealth`,
    MaxManaDropSmall: String.raw`Items\Loot\MaxManaDrop_Preview`,
    RoomMoneyTinyDrop: String.raw`Items\Loot\MoneyDrop_Preview`,
    ArmorBoost: String.raw`Items\Loot\ArmorBoost`,
    RoomRewardHealDrop: String.raw`Items\Loot\HealthItem01`,
    StoreRewardRandomStack: String.raw`Items\Loot\PomSlice`,
    TalentDrop: String.raw`Items\Loot\TalentDrop\TalentDrop0001`,
    TalentBigDrop: String.raw`Items\Loot\TalentDrop\TalentDrop0001`,
    MinorTalentDrop: String.raw`Items\Loot\TalentDropMinor\TalentDropMinor0001`,
    ElementalBoost: String.raw`Items\Loot\ElementalEssence`,
    ...Object.fromEntries(["Air", "Earth", "Fire", "Water"].map((el) => [`${el}Boost`, `Items\\Loot\\Essence${el}`])),
    GiftDrop: `${RESOURCES}\\Other\\GiftDrop`,
    MetaCurrencyDrop: `${RESOURCES}\\Common\\MetaCurrency`,
    MetaCurrencyBigDrop: `${RESOURCES}\\Common\\MetaCurrency`,
    MetaCardPointsCommonDrop: `${RESOURCES}\\Common\\MetaCardPointsCommon`,
    MetaCardPointsCommonBigDrop: `${RESOURCES}\\Common\\MetaCardPointsCommon`,
    MemPointsCommonDrop: `${RESOURCES}\\Common\\MemPointsCommon`,
    GemPointsBigDrop: `${RESOURCES}\\Other\\GemPoints`,
    Mixer5CommonDrop: `${RESOURCES}\\Other\\Mixer5Common`,
    ...Object.fromEntries([..."FGHINOPQ"].map((biome) => [`Mixer${biome}BossDrop`, `${RESOURCES}\\Boss\\Mixer${biome}Boss`])),
    ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((n) => [`ClockworkCountdown${n}`, `Items\\Loot\\PreviewOnly\\ClockworkCountdown${n}`])),
  },
  slab: (rarity) => `${GUI}\\BoonSelect\\BoonSlot_${capital(known(rarity))}`,
  backdrop: (_view, biome) => {
    const place = biome && SURFACE.has(biome) ? "VictoryScreenSurface" : "VictoryScreenUnderworld";
    return `${GUI}\\${place}\\${place}`;
  },
  life: String.raw`GUI\HUD\HealthBar_1upMel`,
  coin: String.raw`GUI\Icons\Currency_Big`,
  element: (el) => `GUI\\Icons\\Element_${el}`,
  // Each character has a package. Which mood it holds differs: Zeus only "Pleased", Hestia only "Annoyed".
  portrait: (id) => {
    const who = PEOPLE[id] ?? id;
    return {
      package: `${PACKAGES}/${who}.pkg`,
      sprites: [new RegExp(`\\\\Portraits_${who}_01$`), new RegExp(`\\\\Portraits_${who}_(?!Baby|Bath|Frozen)[A-Za-z]+_?01$`)],
    };
  },
  small: (id) => `Portraits\\Codex\\CodexPortrait_${id}`,
  faces: { Zeus: [0.39, 0.2], Hestia: [0.47, 0.32], Hecate: [0.36, 0.33] },
};
