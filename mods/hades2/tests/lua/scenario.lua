-- One short run, made of the game's own data: menu, first boons, a door choice, an offer, Hecate.
CurrentRun, CurrentHubRoom = nil, nil
GameState = { UseRecord = { ZeusUpgrade = 4, PoseidonUpgrade = 3, HestiaUpgrade = 2, ApolloUpgrade = 2, AphroditeUpgrade = 1, HermesUpgrade = 1 }, TextLinesRecord = {}, StoreItemPins = {}, Resources = { Money = 240 }, ShrineUpgrades = {}, Flags = {}, WorldUpgrades = {}, WorldUpgradesAdded = {}, TraitsTaken = {}, LifetimeResourcesGained = {} }
MapState = { OfferedExitDoors = {} }
ActiveScreens, ActiveScreenOrder, ActiveEnemies, ScreenAnchors, SessionMapState = {}, {}, {}, {}, {}
frames(1)
local function trait(name, rarity, level)
	local t = DeepCopyTable(TraitData[name])
	t.Name, t.Rarity, t.StackNum = name, rarity, level
	return t
end
CurrentRun = {
	Hero = { Health = 88.4, MaxHealth = 130, Mana = 60, MaxMana = 90, HealthBuffer = 0, LastStands = { {} }, MaxLastStands = 1, Weapons = { WeaponStaffSwing = true },
		Elements = {}, SlottedTraits = {}, TraitDictionary = {},
		Traits = { trait("BaseStaffAspect", "Common"), trait("PoseidonCastBoon", "Rare", 2), trait("ApolloSprintBoon", "Common") } },
	CurrentRoom = { Name = "F_Combat05", RoomSetName = "F", Encounter = {} }, RunDepthCache = 6, BiomeDepthCache = 5, SpellCharge = 0, NumRerolls = 2, EnteredBiomes = 1,
	BannedTraits = {}, PickedTraits = {}, LootTypeHistory = { PoseidonUpgrade = 1, ApolloUpgrade = 1 }, UseRecord = {}, TextLinesRecord = {},
}
for _, t in ipairs(CurrentRun.Hero.Traits) do CurrentRun.Hero.TraitDictionary[t.Name] = { t } end
frames(3)
CurrentRun.CurrentRoom.ExitsUnlocked = true
local at = { [11] = { X = 900, Y = 0 }, [12] = { X = 200, Y = 0 }, [13] = { X = 1500, Y = 0 } }
function GetLocation(a) return at[a.Id] end
MapState.OfferedExitDoors = {
	[11] = { ObjectId = 11, Room = { Name = "F_Combat06", ChosenRewardType = "Boon", ForceLootName = "HestiaUpgrade" } },
	[12] = { ObjectId = 12, Room = { Name = "F_Combat07", ChosenRewardType = "Boon", ForceLootName = "ZeusUpgrade" } },
}
frames(2)
MapState.OfferedExitDoors = {}
CurrentRun.CurrentRoom = { Name = "F_Combat07", RoomSetName = "F", Encounter = {} }
frames(1)
local source = DeepCopyTable(LootData.ZeusUpgrade)
source.Name = "ZeusUpgrade"
source.UpgradeOptions = { { ItemName = "ZeusWeaponBoon", Rarity = "Rare" }, { ItemName = "ZeusCastBoon", Rarity = "Epic", TraitToReplace = "PoseidonCastBoon", OldRarity = "Rare" }, { ItemName = "ZeusManaBoon", Rarity = "Common" } }
local screen = { Name = "UpgradeChoice", Source = source, UpgradeButtons = { {}, {} } }
ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice, ActiveScreenOrder[1] = screen, screen, "UpgradeChoice"
frames(0.5)
screen.UpgradeButtons[3] = {}
frames(2)
ActiveScreens.UpgradeChoice, ActiveScreenOrder[1] = nil, nil
local strike = trait("ZeusWeaponBoon", "Rare")
table.insert(CurrentRun.Hero.Traits, strike); CurrentRun.Hero.TraitDictionary.ZeusWeaponBoon = { strike }
frames(2)
-- Echo's gifts, marked the way the game's EchoChoice does it.
local echo = { Name = "NPC_Echo_01", UpgradeOptions = {} }
for i, o in ipairs(PresetEventArgs.EchoBenefitChoices.UpgradeOptions) do echo.UpgradeOptions[i] = { Type = "Trait", ItemName = o.ItemName, Rarity = "Epic" } end
screen = { Name = "UpgradeChoice", Source = echo, UpgradeButtons = echo.UpgradeOptions }
ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice = screen, screen
frames(0.5)
ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice = nil, nil
frames(0.5)
-- Every curse Chaos can give, with the numbers the game's own code works out, on a run that can reroll.
CurrentRun.Hero.TraitDictionary.PanelRerollMetaUpgrade = { {} }
CurrentRun.Hero.HeroTraitValuesCache = {}
RandomFloat, RandomInt = function(a, b) return (a + b) / 2 end, function(a, b) return math.floor((a + b) / 2) end
local chaos = DeepCopyTable(LootData.TrialUpgrade)
chaos.Name, chaos.ObjectId = "TrialUpgrade", 77
for _, id in ipairs(LootData.TrialUpgrade.TemporaryTraits) do
	local data = GetProcessedTraitData({ Unit = CurrentRun.Hero, TraitName = id, Rarity = "Common" })
	SetTraitTextData(data)
	chaos.UpgradeOptions = { { Type = "TransformingTrait", ItemName = "ChaosWeaponBlessing", SecondaryItemName = id, Rarity = "Common" } }
	screen = { Name = "UpgradeChoice", Source = chaos, UpgradeButtons = { { Data = data } } }
	ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice = screen, screen
	frames(0.3)
end
-- Every blessing, put inside a curse the way the game's CreateUpgradeChoiceButton does it.
for _, id in ipairs(LootData.TrialUpgrade.PermanentTraits) do
	local rarity = id == "ChaosLastStandBlessing" and "Legendary" or "Epic"
	local after = GetProcessedTraitData({ Unit = CurrentRun.Hero, TraitName = id, Rarity = rarity })
	local data = GetProcessedTraitData({ Unit = CurrentRun.Hero, TraitName = "ChaosNoMoneyCurse", Rarity = rarity })
	data.OnExpire = data.OnExpire or {}
	data.OnExpire.TraitData = after
	SetTraitTextData(after)
	SetTraitTextData(data)
	chaos.UpgradeOptions = { { Type = "TransformingTrait", ItemName = id, SecondaryItemName = "ChaosNoMoneyCurse", Rarity = rarity } }
	screen = { Name = "UpgradeChoice", Source = chaos, UpgradeButtons = { { Data = DeepCopyTable(data) } } }
	ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice = screen, screen
	frames(0.3)
end
ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice, CurrentRun.Hero.TraitDictionary.PanelRerollMetaUpgrade = nil, nil, nil
CurrentRun.CurrentRoom = { Name = "F_Boss01", RoomSetName = "F", Encounter = {} }
local boss = DeepCopyTable(EnemyData.Hecate)
boss.Name, boss.Health, boss.ObjectId, boss.AIStageActive = "Hecate", boss.MaxHealth, 99, 1
ActiveEnemies = { [99] = boss, [5] = { Name = "Wisp", Health = 10, MaxHealth = 10 } }
frames(2)
boss.Health, boss.AIStageActive = 2904, 3
frames(2)
-- Scylla and her band share one bar.
local fight = DeepCopyTable(EncounterData.BossScylla01)
fight.Name, fight.HealthBarUnitIds = "BossScylla01", {}
ActiveEnemies = {}
CurrentRun.CurrentRoom = { Name = "G_Boss01", RoomSetName = "G", Encounter = fight }
function GetIdsByType() return { 1, 2, 3 } end
for i, who in ipairs(fight.GroupHealthBarTypes) do
	local unit = DeepCopyTable(EnemyData[who])
	unit.Name, unit.Health, unit.ObjectId = who, unit.MaxHealth, i
	ActiveEnemies[i] = unit
end
local later = thread
thread = function() end
SetupGroupHealthBar(fight)
thread = later
ActiveEnemies[2].Health = 100
frames(2)
for _, l in ipairs(LOGS) do print(l) end
