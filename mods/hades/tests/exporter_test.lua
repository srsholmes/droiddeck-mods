-- Runs the exporter against a small invented game. Usage: lua exporter_test.lua <package folder> <output file>
local here, output = arg[1], arg[2]
local E = dofile(here .. "/tests/engine.lua")
local EXPORTER = here .. "/game/HadesDS/Exporter.lua"
local all = {}

local function has(line, piece, what)
	if not (line and line:find(piece, 1, true)) then
		error((what or "expected") .. ": " .. piece .. "\n in: " .. tostring(line), 2)
	end
end
local function lacks(line, piece) if line and line:find(piece, 1, true) then error("unexpected " .. piece .. "\n in: " .. line, 2) end end
local function take()
	local lines = E.take()
	for _, line in ipairs(lines) do all[#all + 1] = line end
	return lines
end
local function after(seconds)
	E.run(seconds)
	return take()
end

local NAMES = { ZeusUpgrade = "Zeus", PoseidonUpgrade = "Poséidon", TrialUpgrade = "Chaos", HermesUpgrade = "Hermes",
	ZeusWeaponTrait = 'Lightning "Strike"\\n{#Bold}Now', SwordWeapon = "Blade", Tartarus = "Tartarus", Harpy_Full = "Megaera, the Fury", Harpy = "Megaera", Harpy_Nick = "Meg", Harpy_Long = "Megaera the First", Curse = "Pauper's",
	WeaponUpgrade = "Hammer", StackUpgrade = "Pom", RoomRewardMoneyDrop = "Obol", GemDrop = "Gemstones", GemDropRunProgress = "Gemstones, Brilliant",
	OddRunProgress = "Odd, Better", ChaosCurseSpawnTrait = "Roiling", ChaosCombo_ChaosCurseSpawnTrait_Blessing = "Roiling Soul", HammerTrait = "Big Sword", SwordAspect = "Aspect of Z" }

local function trait(name, more)
	local t = { Name = name, Icon = "Icon_" .. name }
	for k, v in pairs(more or {}) do t[k] = v end
	return t
end

local LEGEND = { Legendary = {} }
local COMMON = { Common = {}, Rare = {}, Epic = {} }

local function world()
	function GetDisplayName(a) return NAMES[a.Text] or a.Text end
	function HasDisplayName(a) return NAMES[a.Text] ~= nil end
	function GetLanguage() return "en" end
	function GetLocation(a) return { X = -a.Id, Y = 0 } end
	function GetNumMetaUpgrades() return 0 end
	ActiveScreens = {}
	function IsScreenOpen(name) return ActiveScreens[name] ~= nil end
	E.gateCalls = {}
	function IsGameStateEligible(_, req)
		E.gateCalls[#E.gateCalls + 1] = req
		assert(req.ChanceToPlay == nil, "that would roll the game's dice")
		return not req.RequiredFalseTrait
	end
	TraitData = {
		ZeusWeaponTrait = trait("ZeusWeaponTrait", { Slot = "Melee", RarityLevels = COMMON }),
		ZeusRushTrait = trait("ZeusRushTrait", { Slot = "Rush", RarityLevels = COMMON }),
		ZeusShoutTrait = trait("ZeusShoutTrait", { Slot = "Shout" }),
		ZeusLegend = trait("ZeusLegend", { RarityLevels = LEGEND, RequiredFalseTrait = "X", ChanceToPlay = 0.5 }),
		PoseidonRangedTrait = trait("PoseidonRangedTrait", { Slot = "Ranged" }),
		DuoTrait = trait("DuoTrait", { IsDuoBoon = true, RarityLevels = LEGEND, RequiredFalseRewardType = "Devotion" }),
		TwoOfTrait = trait("TwoOfTrait", { RarityLevels = LEGEND }),
		HermesDash = trait("HermesDash"),
		Blessing = trait("Blessing"), Curse = trait("Curse", { HiddenRoomReward = true }),
		HammerTrait = trait("HammerTrait", { Frame = "Hammer" }),
		SwordAspect = trait("SwordAspect"), Collar = trait("Collar", { Slot = "Keepsake" }),
		GodModeTrait = trait("GodModeTrait"), Unseen = trait("Unseen", { Hidden = true }),
	}
	ConsumableData = { FallbackMoneyDrop = { Icon = "Coin" } }
	local function god(ids, more)
		local g = { GodLoot = true, TraitIndex = {} }
		for _, id in ipairs(ids) do g.TraitIndex[id] = true end
		for k, v in pairs(more or {}) do g[k] = v end
		return g
	end
	LootData = {
		BaseLoot = { GodLoot = true, DebugOnly = true },
		ZeusUpgrade = god({ "ZeusWeaponTrait", "ZeusRushTrait", "ZeusShoutTrait", "ZeusLegend", "DuoTrait" }, { Icon = "SymbolZeus" }),
		PoseidonUpgrade = god({ "PoseidonRangedTrait", "DuoTrait", "TwoOfTrait", "SomeDrop" }, { Icon = "SymbolPoseidon" }),
		HermesUpgrade = god({ "HermesDash" }, { GodLoot = false, Icon = "SymbolHermes" }),
		TrialUpgrade = god({ "Blessing", "Curse" }, { GodLoot = false, TransformingTraits = true, Icon = "SymbolChaos" }),
		WeaponUpgrade = god({ "HammerTrait" }, { GodLoot = false, DebugOnly = true }),
		StackUpgrade = { GodLoot = false, DebugOnly = true, StackOnly = true },
		HadesUpgrade = god({}, { DebugOnly = true }),
	}
	BoonInfoScreenData = { TraitRequirementsDictionary = {
		ZeusLegend = { OneOf = { "ZeusWeaponTrait", "ZeusShoutTrait" }, Type = "OneOf", PriorityChance = 0.5 },
		DuoTrait = { OneFromEachSet = { { "ZeusWeaponTrait", "ZeusRushTrait" }, { "PoseidonRangedTrait" } }, Type = "OneFromEachSet" },
		TwoOfTrait = { OneFromEachSet = { { "A", "B" }, { "B", "C" }, { "A", "C" } }, Type = "TwoOf" },
	} }
	WeaponUpgradeData = { SwordWeapon = { { RequiredInvestmentTraitName = "SwordAspect" }, { TraitName = "Other" } } }
end

local function newRun()
	GameState = { LootPickups = { ZeusUpgrade = 3 }, LastAwardTrait = "Collar", LastWeaponUpgradeData = {} }
	CurrentRun = {
		Money = 45, NumRerolls = 2, RunDepthCache = 4, LootTypeHistory = { ZeusUpgrade = 1 },
		CurrentRoom = { Name = "A_Combat04", RoomSetName = "Tartarus" },
		Hero = { Health = 41.6, MaxHealth = 75, LastStands = { {}, {} }, MaxLastStands = 3, SuperMeter = 40, SuperMeterLimit = 100,
			Weapons = { SwordWeapon = true, RushWeapon = true },
			Traits = { TraitData.SwordAspect, TraitData.Collar, trait("ZeusWeaponTrait", { Rarity = "Rare" }), TraitData.Unseen,
				trait("ZeusWeaponTrait", { Rarity = "Rare" }), trait("HammerTrait", {}), TraitData.GodModeTrait } },
	}
	CurrentDeathAreaRoom, OfferedExitDoors, ActiveEnemies = nil, {}, {}
	CurrentLootData, ScreenAnchors = nil, {}
end

-- What the save would hold: every global the game does not ignore. Compared before and after.
local function globals()
	local seen = {}
	for key, value in pairs(_G) do seen[key] = value end
	return seen
end
local function snapshot(value, depth)
	if type(value) ~= "table" then return tostring(value) end
	if depth > 8 then return "..." end
	local parts = {}
	for k, v in pairs(value) do parts[#parts + 1] = tostring(k) .. "=" .. snapshot(v, depth + 1) end
	table.sort(parts)
	return "{" .. table.concat(parts, ",") .. "}"
end

world()
local before = globals()

-- 1. On the title screen: says hello and where we are, and nothing that needs a profile.
dofile(EXPORTER)
local lines = after(3)
has(lines[1], 'HADESDS:{"t":"hello","v":1,"session":"')
has(lines[1], '"seq":1,"game":"hades","exporter":"0.1.7","tested":"10929685","state":"ok"')
has(E.newest("context", lines), '"where":"menu","paused":false')
has(E.newest("run", lines), '"active":false}')
has(E.newest("doors", lines), '"exits":[]}')
has(E.newest("offer", lines), '"open":false}')
has(E.newest("boss", lines), '"list":[]}')
has(E.newest("beat", lines), '"t":"beat"')
assert(not E.newest("rules", lines), "no rules before a profile is loaded")

-- 2. A run.
newRun()
E.fire("load", "A_Combat04")
local frozen = snapshot({ GameState, CurrentRun, TraitData, LootData, BoonInfoScreenData }, 0)
lines = after(2)
has(E.newest("context", lines), '"where":"run"')
local run = E.newest("run", lines)
has(run, '"active":true,"hp":42,"maxHp":75,"lives":2,"maxLives":3,"gold":45,"biome":"Tartarus","biomeName":"Tartarus","depth":4,"room":"A_Combat04"')
has(run, '"weapon":"SwordWeapon","weaponName":"Blade","aspect":"SwordAspect","aspectName":"Aspect of Z","keepsake":"Collar"')
has(run, '"traits":[{"id":"Collar","icon":"Icon_Collar"},{"id":"ZeusWeaponTrait","rarity":"Rare","level":2,"slot":"Melee"},{"id":"HammerTrait","name":"Big Sword","icon":"Icon_HammerTrait"}]')
has(run, '"gods":["Zeus"],"eligible":{"ZeusLegend":false},"rerolls":2')
lacks(run, '"call"') lacks(run, '"armor"')
assert(snapshot({ GameState, CurrentRun, TraitData, LootData, BoonInfoScreenData }, 0) == frozen, "the exporter changed the game's data")

-- Rules: one message, Duos once, the game's data unchanged, no Type label.
local rules = {}
for _, line in ipairs(lines) do if line:find('"t":"rules"', 1, true) then rules[#rules + 1] = line end end
assert(#rules == 1, "one message, got " .. #rules)
has(rules[1], '"HermesDash":{')
has(rules[1], '"DuoTrait":{"gods":["Poseidon","Zeus"],"kind":"duo","icon":"Icon_DuoTrait"}')
has(rules[1], '"DuoTrait":{"OneFromEachSet":[["ZeusWeaponTrait","ZeusRushTrait"],["PoseidonRangedTrait"]]}')
has(rules[1], '"TwoOfTrait":{"OneFromEachSet":[["A","B"],["B","C"],["A","C"]]}')
lacks(rules[1], "SomeDrop") lacks(rules[1], "Type\"")
local gods = E.newest("gods", lines)
has(gods, '"Chaos":{"name":"Chaos","met":false},"Hermes":{"name":"Hermes","met":false}')
has(gods, '"Zeus":{"name":"Zeus","met":true}')
has(rules[1], [["ZeusWeaponTrait":{"name":"Lightning \"Strike\" Now","god":"Zeus","slot":"Melee","icon":"Icon_ZeusWeaponTrait"}]])
has(rules[1], '"ZeusLegend":{"OneOf":["ZeusWeaponTrait","ZeusShoutTrait"]}')

-- 3. Nothing changed: a beat about every two seconds, and each topic again about every ten in case a line got lost.
after(12)
local latest = {}
for _, line in ipairs(all) do latest[line:match('"t":"(%w+)"')] = line:gsub('"seq":%d+', "") end
lines = after(24)
local times = {}
for _, line in ipairs(lines) do
	local topic = line:match('"t":"(%w+)"')
	times[topic] = (times[topic] or 0) + 1
	if topic ~= "beat" then assert(line:gsub('"seq":%d+', "") == latest[topic], "a repeat says the same: " .. line) end
end
assert(times.beat >= 11 and times.beat <= 13, "beats: " .. times.beat)
assert(times.rules == 1, "the boon list goes out once more after half a minute: " .. tostring(times.rules))
local again = 0
for _, line in ipairs(after(600)) do if line:find('"t":"rules"', 1, true) then again = again + 1 end end
assert(again >= 1 and again <= 2, "and then every five minutes: " .. again)
for _, topic in ipairs({ "hello", "gods", "context", "run", "doors", "offer", "boss" }) do
	assert(times[topic] == 2, topic .. " repeated " .. tostring(times[topic]) .. " times in 24 s")
end

-- 4. A call, armour, the Duo's needs met, God Mode's own rate limit of twice a second.
local hero = CurrentRun.Hero
hero.HealthBuffer = 10.2
table.insert(hero.Traits, trait("ZeusShoutTrait", { AddShout = {}, Rarity = "Epic" }))
table.insert(hero.Traits, trait("PoseidonRangedTrait", {}))
CurrentRun.LootTypeHistory.PoseidonUpgrade = 1
CurrentRun.LootTypeHistory.HermesUpgrade = 1
lines = after(1.5)
run = E.newest("run", lines)
has(run, '"armor":10,"call":0.4,')
has(run, '"gods":["Hermes","Poseidon","Zeus"]')
has(run, '"eligible":{"DuoTrait":true,"ZeusLegend":false}')
for _, l in ipairs(after(1)) do lines[#lines + 1] = l end
local again = {}
for _, l in ipairs(lines) do if l:find('"t":"gods"', 1, true) then again[#again + 1] = l end end
assert(#again == 1, "the gods are sent again once: " .. #again)
has(again[1], '"Hermes":{"name":"Hermes","met":true},"Poseidon":{"name":"Poséidon","met":true}')
local runs = 0
for i = 1, 40 do
	CurrentRun.Money = CurrentRun.Money + 1
	for _, line in ipairs(after(0.1)) do if line:find('"t":"run"', 1, true) then runs = runs + 1 end end
end
assert(runs >= 6 and runs <= 8, "run is sent at most twice a second: " .. runs .. " in 4 s")

-- 5. An offer. Quiet until the buttons exist, then at once; reroll; close.
local loot = { Name = "ZeusUpgrade", StackNum = 1, UpgradeOptions = {
	{ ItemName = "ZeusRushTrait", Type = "Trait", Rarity = "Epic", TraitToReplace = "ZeusWeaponTrait", OldRarity = "Rare" },
	{ ItemName = "DuoTrait", Type = "Trait", Rarity = "Legendary" },
	{ ItemName = "ZeusLegend", Type = "Trait", Rarity = "Legendary", Blocked = true } } }
ActiveScreens.BoonMenu = {}
ScreenAnchors.ChoiceScreen = { Components = {} }
assert(not E.newest("offer", after(0.25)), "no offer before its buttons are drawn")
ScreenAnchors.ChoiceScreen.Components.PurchaseButton1 = { LootData = loot }
lines = after(0.15)
local offer = E.newest("offer", lines)
has(offer, '"open":true,"source":"ZeusUpgrade","kind":"boon","god":"Zeus","name":"Zeus","options":[{"id":"ZeusRushTrait","rarity":"Epic","slot":"Rush","icon":"Icon_ZeusRushTrait","replaces":"ZeusWeaponTrait","oldLevel":2,"level":2}')
has(offer, '{"id":"DuoTrait","rarity":"Duo","icon":"Icon_DuoTrait"}')
has(offer, '"id":"ZeusLegend","rarity":"Legendary","icon":"Icon_ZeusLegend","blocked":true}]}') -- two rerolls left, but the Mirror talent for them is not chosen
loot.UpgradeOptions = { { ItemName = "FallbackMoneyDrop", Type = "Consumable", Rarity = "Common" } }
has(E.newest("offer", after(0.15)), '"options":[{"id":"FallbackMoneyDrop","rarity":"Common","icon":"Coin"}]')
ActiveScreens.BoonMenu, ScreenAnchors.ChoiceScreen = nil, nil
has(E.newest("offer", after(0.15)), '"open":false')

local function openOffer(data)
	ActiveScreens.BoonMenu, ScreenAnchors.ChoiceScreen = {}, { Components = { PurchaseButton1 = { LootData = data } } }
	local line = E.newest("offer", after(0.15))
	ActiveScreens.BoonMenu, ScreenAnchors.ChoiceScreen = nil, nil
	after(0.15)
	return line
end
offer = openOffer({ Name = "StackUpgrade", StackOnly = true, StackNum = 2, UpgradeOptions = { { ItemName = "ZeusWeaponTrait", Rarity = "Common" } } })
has(offer, '"source":"StackUpgrade","kind":"pom","name":"Pom"') has(offer, '"oldLevel":2,"level":4') lacks(offer, '"god"')
offer = openOffer({ Name = "TrialUpgrade", UpgradeOptions = { { ItemName = "Blessing", SecondaryItemName = "Curse", Type = "TransformingTrait", Rarity = "Rare" } } })
has(offer, '"source":"TrialUpgrade","kind":"chaos","god":"Chaos","name":"Chaos"') has(offer, '"curse":"Curse","curseName":"Pauper\'s"') lacks(offer, "curseText")
offer = openOffer({ Name = "WeaponUpgrade", UpgradeOptions = { { ItemName = "HammerTrait", Rarity = "Common" } } })
has(offer, '"kind":"hammer","name":"Hammer"') lacks(offer, "rarity")

-- Rerolls: only with the Mirror talent, never for hammers or where the game blocks them, and only while they can be paid.
IsMetaUpgradeSelected = function(name) return name == "RerollPanelMetaUpgrade" end
RerollCosts = { Boon = 1, Shop = 1, Hammer = -1, ReuseIncrement = 1 }
local function rerollsOf(name, more)
	local data = { Name = name, ObjectId = 77, UpgradeOptions = { { ItemName = "ZeusRushTrait", Rarity = "Common" } } }
	for k, v in pairs(more or {}) do data[k] = v end
	return tonumber(openOffer(data):match('"rerolls":(%d+)'))
end
assert(rerollsOf("ZeusUpgrade") == 2 and rerollsOf("StackUpgrade", { StackOnly = true }) == 2)
assert(rerollsOf("WeaponUpgrade") == nil, "the game offers no reroll for a hammer")
assert(rerollsOf("ZeusUpgrade", { BlockReroll = true }) == nil)
CurrentRun.CurrentRoom.SpentRerolls = { [77] = 1, [78] = 5 }
assert(rerollsOf("ZeusUpgrade") == 2, "the second one costs two, and two are left")
CurrentRun.CurrentRoom.SpentRerolls = { [77] = 2 }
assert(rerollsOf("ZeusUpgrade") == nil, "the third one costs three")
CurrentRun.CurrentRoom.SpentRerolls = nil
RerollCosts = nil
assert(rerollsOf("ZeusUpgrade") == nil)
IsMetaUpgradeSelected = nil

-- Chaos: the pair's own name, and the curse with the numbers behind its button.
local function chaosOffer(curse, data)
	ActiveScreens.BoonMenu = {}
	ScreenAnchors.ChoiceScreen = { Components = { PurchaseButton1 = { Data = data, LootData = { Name = "TrialUpgrade", UpgradeOptions = { { ItemName = "Blessing", SecondaryItemName = curse, Rarity = "Rare" } } } } } }
	local line = E.newest("offer", after(0.15))
	ActiveScreens.BoonMenu, ScreenAnchors.ChoiceScreen = nil, nil
	after(0.15)
	return line
end
offer = chaosOffer("ChaosCurseSpawnTrait", { Name = "ChaosCurseSpawnTrait", TooltipSpawnMultiplier = 34, RemainingUses = 4 })
has(offer, '"name":"Roiling Soul","rarity":"Rare"') has(offer, '"curseName":"Roiling","curseText":"34% more foes for 4 encounters"')
has(chaosOffer("ChaosCurseMoveSpeedTrait", { Name = "ChaosCurseMoveSpeedTrait", TooltipSpeed = -45, RemainingUses = 1 }), '"curseText":"You move 45% slower for 1 encounter"')
has(chaosOffer("ChaosCurseHiddenRoomReward", { Name = "ChaosCurseHiddenRoomReward", RemainingUses = 5, UsesAsRooms = true }), '"curseText":"Doors hide their rewards for 5 chambers"')
for _, data in ipairs({ { Name = "ChaosCurseSpawnTrait", RemainingUses = 4 }, { Name = "Another", TooltipSpawnMultiplier = 34 }, "odd" }) do
	offer = chaosOffer("ChaosCurseSpawnTrait", data)
	has(offer, '"curseName":"Roiling"') lacks(offer, "curseText") -- a number we cannot read is not made up
end

-- 6. Doors: nothing before they unlock, only what they show, left to right (the mock puts higher ids further left).
local function door(id, room, more)
	local d = { ObjectId = id, Room = room, Name = "ExitDoor", ReadyToUse = true }
	for k, v in pairs(more or {}) do d[k] = v end
	OfferedExitDoors[id] = d
	return d
end
local zeus = door(5, { ChosenRewardType = "Boon", ForceLootName = "ZeusUpgrade" }, { ReadyToUse = false })
door(6, nil)
assert(not E.newest("doors", after(1)), "a locked door is not news")
zeus.ReadyToUse = true
has(E.newest("doors", after(0.3)), '"exits":[{"id":5,"reward":"Boon","god":"Zeus","name":"Zeus","icon":"SymbolZeus"}]')
OfferedExitDoors = {}
door(9, { ChosenRewardType = "RoomRewardMoneyDrop", RewardPreviewIcon = "RoomElitePreview2" })
door(8, { ChosenRewardType = "Devotion", Encounter = { LootAName = "ZeusUpgrade", LootBName = "PoseidonUpgrade" } })
door(7, { ChosenRewardType = "HermesUpgrade" })
door(4, {})
door(3, { ChosenRewardType = "Shop" })
door(2, { ChosenRewardType = "Boon", ForceLootName = "ZeusUpgrade", RewardPreviewIcon = "RoomElitePreview4" })
door(1, { NextRoomSet = { "Asphodel" }, ChosenRewardType = "Boon", ForceLootName = "ZeusUpgrade" })
door(0, { ChosenRewardType = "TrialUpgrade", ForceLootName = "ZeusUpgrade" }, { Name = "SecretDoor", HideRewardPreview = true })
local doors = E.newest("doors", after(0.3))
has(doors, '"exits":[{"id":9,"reward":"RoomRewardMoneyDrop","name":"Obol","icon":"RoomRewardMoneyDropPreview","kind":"miniboss","elite":true},{"id":8,"reward":"Devotion","god":"Zeus","name":"Zeus","icon":"SymbolZeus","also":[{"reward":"Devotion","god":"Poseidon","name":"Poséidon","icon":"SymbolPoseidon"}]},{"id":7,"reward":"HermesUpgrade","god":"Hermes","name":"Hermes","icon":"SymbolHermes"},{"id":4,"kind":"story"},{"id":3,"reward":"Shop","icon":"ShopPreview","kind":"shop"},')
has(doors, '"icon":"SymbolZeus","kind":"boss","elite":true},{"id":1,"kind":"rest"},{"id":0,"reward":"TrialUpgrade","name":"Chaos","kind":"chaos"}]')
GameState.LootPickups.TrialUpgrade = 1
has(E.newest("doors", after(0.3)), '{"id":0,"reward":"TrialUpgrade","god":"Chaos","name":"Chaos","kind":"chaos"}]')
GameState.LootPickups.TrialUpgrade = nil
-- The better kind of a reward goes by the plain name; its own would read like two rewards.
OfferedExitDoors = {}
door(9, { ChosenRewardType = "GemDropRunProgress" })
door(8, { ChosenRewardType = "OddRunProgress" })
has(E.newest("doors", after(0.3)), '"exits":[{"id":9,"reward":"GemDropRunProgress","name":"Gemstones","icon":"GemDropRunProgressPreview"},{"id":8,"reward":"OddRunProgress","name":"Odd, Better","icon":"OddRunProgressPreview"}]')
OfferedExitDoors = {}
door(9, { ChosenRewardType = "RoomRewardMoneyDrop", RewardPreviewIcon = "RoomElitePreview2" })
door(8, { ChosenRewardType = "Devotion", Encounter = { LootAName = "ZeusUpgrade", LootBName = "PoseidonUpgrade" } })
-- A curse hides the rewards, and then nothing about them may leave the game.
table.insert(hero.Traits, TraitData.Curse)
doors = E.newest("doors", after(0.3))
has(doors, '{"id":9,"hidden":true},{"id":8,"hidden":true}')
lacks(doors, "reward") lacks(doors, "Zeus") lacks(doors, "boss")
table.remove(hero.Traits)
-- Where the game draws nothing the way just leads on, under that curse too. It says no more: not even that a boss is behind it.
OfferedExitDoors = {}
door(3, { Name = "B_Intro", HideRewardPreview = true })
door(2, { Name = "D_Hub", ChosenRewardType = "Shop" }, { HideRewardPreview = true })
door(1, { Name = "D_Boss01", ChosenRewardType = "SuperLockKeyDrop", RewardPreviewIcon = "RoomElitePreview4" }, { HideRewardPreview = true })
door(0, {}, { Name = "ShrinePointDoor", HideRewardPreview = true })
local plain = '"exits":[{"id":3,"kind":"exit"},{"id":2,"kind":"exit"},{"id":1,"kind":"exit"},{"id":0,"kind":"challenge"}]'
has(E.newest("doors", after(0.3)), plain)
OfferedExitDoors[4] = { ObjectId = 4, Room = { ChosenRewardType = "GemDrop" }, Name = "ExitDoor", ReadyToUse = true }
table.insert(hero.Traits, TraitData.Curse)
has(E.newest("doors", after(0.3)), '"exits":[{"id":4,"hidden":true},' .. plain:sub(10))
table.remove(hero.Traits)
OfferedExitDoors = {}
has(E.newest("doors", after(0.3)), '"exits":[]')

-- 7. Bosses: real health, marks from the data, one health bar at a time, never more than twice a second.
local fury = { Name = "Harpy", HealthBarTextId = "Harpy_Full", ObjectId = 1, IsBoss = true, UseBossHealthBar = true, Health = 3300, MaxHealth = 4400,
	AIStages = { { AIData = { AIEndHealthThreshold = 0.75 } }, { AIData = { AIEndHealthThreshold = 0.5 } }, {}, { AIData = { AIEndHealthThreshold = 0 } } } }
ActiveEnemies = { [1] = fury, [2] = { Name = "Thug", Health = 10, MaxHealth = 10 } }
has(E.newest("boss", after(0.6)), '"list":[{"id":"Harpy","name":"Megaera, the Fury","short":"Megaera","hp":3300,"maxHp":4400,"frac":0.75,"marks":[0.75,0.5]}]')
local n = 0
for i = 1, 40 do
	fury.Health = fury.Health - 10
	for _, line in ipairs(after(0.1)) do if line:find('"t":"boss"', 1, true) then n = n + 1 end end
end
assert(n >= 6 and n <= 9, "boss lines in 4 s: " .. n)
-- Almost untouched and almost dead: still numbers that JSON knows.
for health, share in pairs({ [4398] = "1", [1] = "0", [4356] = "0.99" }) do
	fury.Health = health
	has(E.newest("boss", after(0.6)), '"hp":' .. health .. ',"maxHp":4400,"frac":' .. share .. ",")
end
-- Some bosses have another name for later meetings. The game picks it when it draws the bar, and so does the page.
fury.AltHealthBarTextIds = { { TextId = "Harpy_Nick", Requirements = { RequiredFalseTrait = "X" } } }
fury.Health = 2500
has(E.newest("boss", after(0.6)), '"name":"Megaera, the Fury","short":"Megaera"')
fury.AltHealthBarTextIds[1].Requirements = {}
has(E.newest("boss", after(0.6)), '"name":"Meg","short":"Meg"')
EnemyHealthDisplayAnchors = { ["1back"] = 7 }
after(0.6)
fury.AltHealthBarTextIds[1].Requirements = { RequiredFalseTrait = "X" }
fury.Health = 2000
has(E.newest("boss", after(0.6)), '"name":"Meg","short":"Meg","hp":2000') -- the bar is there: the name stays
EnemyHealthDisplayAnchors = nil
local again = { Name = "Harpy", HealthBarTextId = "Harpy_Full", ObjectId = 2, IsBoss = true, UseBossHealthBar = true, Health = 9, MaxHealth = 10,
	AltHealthBarTextIds = { { TextId = "Harpy_Long", Requirements = {} } } }
ActiveEnemies = { again }
has(E.newest("boss", after(0.6)), '"name":"Megaera the First","short":"Megaera"')
again.AltHealthBarTextIds[2] = { TextId = "Harpy_Nick", Requirements = {} }
has(E.newest("boss", after(0.6)), '"name":"Megaera, the Fury","short":"Megaera"') -- two fit: the game rolls a die, so the plain one
again.AltHealthBarTextIds[2], again.Name = nil, "HarpyArmored" -- no name of its own, as some harder versions
has(E.newest("boss", after(0.6)), '"id":"HarpyArmored","name":"Megaera the First","short":"Megaera the First"')
local father = { Name = "Hades", ObjectId = 3, IsBoss = true, UseBossHealthBar = true, Health = -5, MaxHealth = 17000, Phases = 2, CurrentPhase = 1,
	InvulnerableFlags = { Phase = true }, ShrineMetaUpgradeName = "S", Stage1 = { Default = {}, [4] = { AIData = { AIEndHealthThreshold = 0.1 } } }, AIStages = {
		{ AIData = { AIEndHealthThreshold = 0.66 }, SelectPactLevelAIStage = "Stage1" }, { AIData = { AIEndHealthThreshold = 0.33 } }, { AIData = { AIEndHealthThreshold = 0 } },
		{ AIData = { AIEndHealthThreshold = 0.5 } }, { AIData = { AIEndHealthThreshold = 0 } } } }
ActiveEnemies = { father }
has(E.newest("boss", after(0.6)), '"hp":0,"maxHp":17000,"frac":0,"phase":1,"phases":2,"marks":[0.66,0.33],"immune":true')
father.CurrentPhase, father.Health, father.InvulnerableFlags = 2, 17000, {}
local line = E.newest("boss", after(0.6))
has(line, '"frac":1,"phase":2,"phases":2,"marks":[0.5]}') lacks(line, "immune")
GetNumMetaUpgrades = function() return 4 end
father.CurrentPhase = 1
has(E.newest("boss", after(0.6)), '"marks":[0.1,0.33]') -- the harder version of a stage is the one read
father.AIStages = { { AIData = { AIEndHealthThreshold = 0.5 } }, { AIData = { AIEndHealthThreshold = 0.2, ThresholdOverrideIfInRoom = { Room = "A_Combat04", Value = 0 } } }, { AIData = { AIEndHealthThreshold = 0 } } }
father.Phases = nil
has(E.newest("boss", after(0.6)), '"marks":[0.5]')
father.IsDead = true
has(E.newest("boss", after(0.6)), '"list":[]')
ActiveEnemies = {}

-- 8. Pause is told at once, from the game's event, because the scripts may then stand still.
after(1)
E.fire("open", "PauseScreen")
has(E.newest("context", take()), '"where":"run","paused":true')
E.fire("close", "PauseScreen")
has(E.newest("context", take()), '"where":"run","paused":false')

ActiveScreens.TraitTrayScreen, ActiveScreens.Codex = {}, {}
has(E.newest("context", after(0.2)), '"paused":false,"screen":"TraitTrayScreen"')
ActiveScreens.TraitTrayScreen, ActiveScreens.Codex = nil, nil
lacks(E.newest("context", after(0.2)), "screen")

-- The Hydra is the only boss of Asphodel, and is named only to a player who has met her.
CurrentRun.CurrentRoom.RoomSetName = "Asphodel"
lacks(E.newest("run", after(0.6)), "nextBoss")
GameState.EncountersOccurredCache = { BossHydra = 1 }
has(E.newest("run", after(0.6)), '"nextBoss":"HydraHeadImmortal"')
for region, fight in pairs({ Elysium = { "BossTheseusAndMinotaur", "Theseus" }, Styx = { "BossHades", "Hades" } }) do
	CurrentRun.CurrentRoom.RoomSetName = region
	lacks(E.newest("run", after(0.6)), "nextBoss")
	GameState.EncountersOccurredCache[fight[1]] = 1
	has(E.newest("run", after(0.6)), '"nextBoss":"' .. fight[2] .. '"')
end
-- Each level of Extreme Measures reaches one region further. Nothing is said of a boss the player has not met.
local levels, heat = GetNumMetaUpgrades, 0
GetNumMetaUpgrades = function(name) return name == "BossDifficultyShrineUpgrade" and heat or 0 end
for region, from in pairs({ Asphodel = 2, Elysium = 3, Styx = 4 }) do
	CurrentRun.CurrentRoom.RoomSetName = region
	for level = 0, 4 do
		heat, CurrentRun.Money = level, CurrentRun.Money + 1
		local line = assert(E.newest("run", after(0.6)))
		if level >= from then has(line, '"nextBossHarder":true') else lacks(line, "nextBossHarder") end
	end
end
local met = GameState.EncountersOccurredCache
GameState.EncountersOccurredCache = {}
lacks(E.newest("run", after(0.6)), "nextBoss")
GameState.EncountersOccurredCache, GetNumMetaUpgrades = met, levels
-- A boss is next until beaten: not while she dies, not when the fight is over, not in the room after it.
local room = CurrentRun.CurrentRoom
local usual, encounter = room.Name, room.Encounter
local function noneNext()
	CurrentRun.Money = CurrentRun.Money + 1 -- so that a line is sent in any case
	lacks(assert(E.newest("run", after(0.6))), "nextBoss")
end
for _, place in ipairs({ { "Asphodel", "B", "HydraHeadImmortal" }, { "Elysium", "C", "Theseus" }, { "Styx", "D", "Hades" } }) do
	local named = '"nextBoss":"' .. place[3] .. '"'
	room.RoomSetName, room.Name, room.Encounter = place[1], place[2] .. "_MiniBoss01", { Completed = true }
	has(E.newest("run", after(0.6)), named, "a lesser boss is not the one")
	room.Name, room.Encounter = place[2] .. "_Boss01", { Completed = false }
	has(E.newest("run", after(0.6)), named, "the fight is still to come")
	room.Encounter.BossKillPresentation = true
	noneNext()
	room.Encounter = { Completed = true }
	noneNext()
	room.Name, room.Encounter = place[2] .. "_PostBoss01", nil
	noneNext()
end
room.Name, room.Encounter = usual, encounter
CurrentRun.CurrentRoom.RoomSetName = "Tartarus"
lacks(E.newest("run", after(0.6)), "nextBoss")
-- Which Fury it is shows when her door is open, and again only when she has been met.
door(9, { Name = "A_Boss02", RewardPreviewIcon = "RoomElitePreview4" })
assert(not E.newest("run", after(0.6)), "a Fury the player has not met is named")
GameState.EncountersOccurredCache = { BossHydra = 1, BossHarpy2 = 1 }
has(E.newest("run", after(0.6)), '"nextBoss":"Harpy2"')
OfferedExitDoors = {}
lacks(E.newest("run", after(0.6)), "nextBoss")

-- Another language: every name is asked for again.
local english = GetDisplayName
GetLanguage = function() return "fr" end
GetDisplayName = function(a) return "FR " .. a.Text end
lines = after(3)
has(E.newest("rules", lines), '"name":"FR ZeusWeaponTrait"')
has(E.newest("gods", lines), '"name":"FR ZeusUpgrade"')
GetLanguage, GetDisplayName = function() return "en" end, english
after(3)

-- 9. Between runs, then back to the title screen.
CurrentDeathAreaRoom = { Name = "DeathArea" }
E.fire("load", "DeathArea")
lines = after(1.5)
has(E.newest("context", lines), '"where":"house"') has(E.newest("run", lines), '"active":false}')
E.fire("open", "MainMenuScreen")
has(E.newest("context", take()), '"where":"menu"')

-- Quitting from a run. The game keeps the run in memory and may load a map behind the title; whatever comes first,
-- or alone, and with the loop standing still, the page must hear that the run is over.
local function backInRun(what)
	E.map = "A_Combat04"
	E.fire("load", "A_Combat04")
	local now = after(1.2)
	has(E.newest("context", now), '"where":"run","paused":false', what)
	has(E.newest("run", now), '"active":true', what)
	has(E.newest("doors", now), '"id":5', what)
	E.fire("open", "PauseScreen")
	take()
end
local function runIsOver(now, what)
	has(E.newest("context", now), '"where":"menu","paused":false', what)
	has(E.newest("run", now), '"active":false}', what)
	has(E.newest("doors", now), '"exits":[]', what)
end
local function staysOver(what)
	for _, topic in ipairs({ "context", "run", "doors" }) do
		local line = E.newest(topic, after(12))
		if line then lacks(line, '"active":true') lacks(line, '"where":"run"') lacks(line, '"id":5') end
	end
	assert(E.waiting() == 1, what .. ": loops " .. E.waiting())
end
CurrentDeathAreaRoom = nil
RoomData, DeathLoopData = { A_Combat04 = {}, A_Combat05 = {} }, { DeathArea = {} }
GetMapName = function() return E.map end
door(5, { ChosenRewardType = "Boon", ForceLootName = "ZeusUpgrade" })

backInRun("menu, then map")
E.fire("open", "MainMenuScreen") runIsOver(take(), "menu, then map")
E.map = "TitleMap" E.fire("load", "TitleMap") staysOver("menu, then map")

backInRun("map, then menu")
E.map = "TitleMap" E.fire("load", "TitleMap") runIsOver(take(), "map, then menu")
E.fire("open", "MainMenuScreen") staysOver("map, then menu")
E.fire("open", "ProfileScreen") E.fire("close", "ProfileScreen") E.fire("close", "MainMenuScreen") staysOver("closing menus")

backInRun("no map at all")
E.fire("open", "MainMenuScreen") runIsOver(take(), "no map at all") staysOver("no map at all")

backInRun("no event at all")
E.fire("close", "PauseScreen")
E.map = "TitleMap" runIsOver(after(1), "no event at all") staysOver("no event at all")

-- With a boon on offer in the middle of a boss fight: neither may stay on the page.
backInRun("offer and boss")
ActiveScreens.BoonMenu, ScreenAnchors.ChoiceScreen = {}, { Components = { PurchaseButton1 = { LootData = { Name = "WeaponUpgrade", UpgradeOptions = {} } } } }
ActiveEnemies = { { Name = "Harpy", ObjectId = 1, IsBoss = true, UseBossHealthBar = true, Health = 10, MaxHealth = 20 } }
lines = after(0.5)
has(E.newest("offer", lines), '"open":true') has(E.newest("boss", lines), '"id":"Harpy"')
E.fire("open", "MainMenuScreen")
lines = take()
runIsOver(lines, "offer and boss")
has(E.newest("offer", lines), '"open":false}') has(E.newest("boss", lines), '"list":[]}')
ActiveScreens.BoonMenu, ScreenAnchors.ChoiceScreen, ActiveEnemies = nil, nil, {}

backInRun("threads dropped")
E.dropThreads()
E.fire("open", "MainMenuScreen") runIsOver(take(), "threads dropped")

backInRun("and playing on") -- a map or a table we know nothing about must not blank the page
E.fire("close", "PauseScreen")
for _, unknown in ipairs({ "", false }) do
	E.map = unknown or nil
	for _, line in ipairs(after(3)) do lacks(line, '"active":false') lacks(line, '"where":"menu"') end
end
RoomData, DeathLoopData, GetMapName, OfferedExitDoors = nil, nil, nil, {}
after(1)

-- Death Defiances down to none: 0 is a number to send, not an unknown.
for left = 1, 0, -1 do
	CurrentRun.Hero.LastStands = { left == 1 and {} or nil }
	has(E.newest("run", after(0.6)), '"lives":' .. left .. ',"maxLives":3')
end
CurrentRun.Hero.LastStands = { {}, {} }

-- Dying ends the run a while before the House has loaded.
CurrentRun.Hero.IsDead = true
lines = after(1)
has(E.newest("context", lines), '"where":"house"') has(E.newest("run", lines), '"active":false}')
CurrentRun.Hero.IsDead = nil
has(E.newest("run", after(1)), '"active":true')

-- Fields the game has not filled in, as in a fresh or an old save: left out, never sent as 0, and no reason to stop.
local fullGame, fullRun, fullLocation = GameState, CurrentRun, GetLocation
GameState, GetLocation = {}, nil
CurrentRun = { Hero = {}, CurrentRoom = {} }
OfferedExitDoors = { [5] = { ObjectId = 5, ReadyToUse = true, Room = { ChosenRewardType = "Boon" } }, [6] = { ReadyToUse = true, Room = {} }, [7] = { ObjectId = 7, ReadyToUse = true } }
ActiveEnemies = { { IsBoss = true, UseBossHealthBar = true }, { Name = "Harpy", IsBoss = true, UseBossHealthBar = true, Health = 5, MaxHealth = 10 } }
E.fire("load", "A_Combat05")
lines = after(12) -- long enough for three errors in a row in any part
run = E.newest("run", lines)
has(run, '"active":true,"traits":[],"gods":[]')
for _, field in ipairs({ "hp", "maxHp", "lives", "gold", "depth", "biome", "weapon", "nextBoss", "rerolls" }) do lacks(run, '"' .. field .. '"') end
has(E.newest("doors", lines), '"exits":[{"id":5,"reward":"Boon"')
has(E.newest("boss", lines), '"list":[{"id":"Harpy"') lacks(E.newest("boss", lines), "},{")
has(E.newest("hello", lines), '"state":"ok"')
GameState, CurrentRun, GetLocation, OfferedExitDoors, ActiveEnemies = fullGame, fullRun, fullLocation, {}, {}
after(1)

-- 10. Loads, with the waiting threads kept or dropped, never leave two loops or none.
CurrentDeathAreaRoom = nil
for i = 1, 5 do
	E.fire("load", "A_Combat05")
	if i % 2 == 0 then E.dropThreads() E.fire("load", "A_Combat05") end
	after(0.5)
	assert(E.waiting() == 1, "loops running: " .. E.waiting())
end

-- 11. The file loaded a second time: only the new copy speaks, in a new session, and one event gives one line.
local old = E.newest("beat", after(3)):match('"session":"([^"]+)"')
dofile(EXPORTER)
E.fire("load", "A_Combat05")
lines = after(3)
for _, l in ipairs(lines) do lacks(l, old) end
assert(E.waiting() == 1, "loops after a second load: " .. E.waiting())
local hellos = 0
for _, l in ipairs(lines) do if l:find('"t":"hello"', 1, true) then hellos = hellos + 1 end end
assert(hellos == 1, "one hello")
E.fire("open", "PauseScreen")
assert(#take() == 1, "one line for one event")
E.fire("close", "PauseScreen")
take()

-- 12. No global of ours, so nothing of ours in the save.
local known = { E = true, arg = true }
for _, name in ipairs({ "GetDisplayName", "HasDisplayName", "GetLanguage", "GetLocation", "GetNumMetaUpgrades", "ActiveScreens", "IsScreenOpen",
	"IsGameStateEligible", "TraitData", "ConsumableData", "LootData", "BoonInfoScreenData", "WeaponUpgradeData", "GameState", "CurrentRun",
	"CurrentDeathAreaRoom", "OfferedExitDoors", "ActiveEnemies", "CurrentLootData", "ScreenAnchors" }) do known[name] = true end
for key in pairs(globals()) do assert(before[key] ~= nil or known[key], "a new global: " .. tostring(key)) end
assert(SaveIgnores.HadesDS, "the mark sits in the table the game never saves")

-- 13. One error is forgiven; three in a row stop everything, and it says so.
local good = CurrentRun.Hero.Traits
CurrentRun.Hero.Traits = "broken"
after(0.9)
CurrentRun.Hero.Traits = good
CurrentRun.Money = 1
has(E.newest("run", after(1)), '"gold":1,')
CurrentRun.Hero.Traits = "broken"
lines = after(4)
has(lines[#lines], '"state":"stopped","reason":"run: ')
assert(E.waiting() == 0, "the loop has ended")
CurrentRun.Hero.Traits = good
E.fire("load", "A_Combat05")
E.fire("open", "PauseScreen")
assert(#after(5) == 0, "stopped means stopped")

-- 14. Scripts this was not written for: says so, does nothing else.
LootData = nil
dofile(EXPORTER)
lines = after(5)
assert(#lines == 2 and E.waiting() == 0, "said twice, in case one is spoiled")
has(lines[2], '"state":"unsupported","reason":"no LootData"')

-- 15. Without the engine's own functions it stays silent instead of failing.
thread = nil
dofile(EXPORTER)
assert(#take() == 0)

local file = assert(io.open(output, "w"))
for _, l in ipairs(all) do file:write(l, "\n") end
file:close()
E.realPrint("exporter: ok on " .. _VERSION .. ", " .. #all .. " lines\n")
