-- A tiny game with the same tables and functions the plugin reads. All names here are made up or plain ids; nothing is copied from the game.
local function boon(slot, more)
	local t = { Icon = "Icon", Slot = slot }
	for k, v in pairs(more or {}) do t[k] = v end
	return t
end
TraitData = {
	ZeusA = boon("Melee"), ZeusB = boon("Ranged"), DemeterA = boon("Melee"), DemeterB = boon("Ranged"), ArtemisA = boon(),
	StormDuo = boon(nil, { IsDuoBoon = true, NotInTrial = true }), FrostLegend = boon(nil, { RarityLevels = { Legendary = {} } }),
	EchoGift = boon(nil, { CustomRarityName = " " }), Infused = boon(nil, { CustomRarityName = "Boon_Infusion" }), SomeHammer = boon(nil, { IsHammerTrait = true }),
}
for id, t in pairs(TraitData) do t.Name = id end
TraitRequirements = { StormDuo = { OneFromEachSet = { { "ZeusA", "ZeusB" }, { "DemeterA", "DemeterB" } } }, FrostLegend = { OneOf = { "DemeterB" } }, ArtemisA = { OneOf = { "ZeusA" } } }
LootData = { ZeusUpgrade = { GodLoot = true }, DemeterUpgrade = { GodLoot = true }, HermesUpgrade = {}, TrialUpgrade = {}, WeaponUpgrade = {}, NPC_Artemis_01 = {} }
ScreenData = { BoonInfo = { TraitDictionary = {
	ZeusUpgrade = { ZeusA = true, ZeusB = true, StormDuo = true }, DemeterUpgrade = { DemeterA = true, DemeterB = true, StormDuo = true, FrostLegend = true },
	NPC_Artemis_01 = { ArtemisA = true }, WeaponUpgrade = { SomeHammer = true },
} } }
RoomData = { A_Room = {}, A_Arrows = { UseDefaultRewardPreview = true } }
WeaponSets, WeaponData = { HeroPrimaryWeapons = { "WeaponStaffSwing" } }, {}
GameState = { UseRecord = { ZeusUpgrade = 1 }, TextLinesRecord = {}, StoreItemPins = {}, Resources = { Money = 5 } }
MapState, ActiveScreens, ActiveScreenOrder, ActiveEnemies, ScreenAnchors = { OfferedExitDoors = {} }, {}, {}, {}, {}

local function holds(id) for _, t in ipairs(CurrentRun.Hero.Traits) do if t.Name == id then return true end end return false end
function HasTraitRequirements(id)
	local r = TraitRequirements[id]
	for _, x in ipairs(r.OneOf or {}) do if holds(x) then return true end end
	if not r.OneFromEachSet then return false end
	for _, set in ipairs(r.OneFromEachSet) do
		local found = false
		for _, x in ipairs(set) do found = found or holds(x) end
		if not found then return false end
	end
	return true
end
function IsTraitEligible(t) return not CurrentRun.BannedTraits[t.Name] and not (t.NotInTrial and CurrentRun.CurrentRoom.ChosenRewardType == "Devotion") end
function HasHeroTraitValue() end
function GetHeroTrait() end
function GetLocation(a) CLOCK = CLOCK + (SLOW_DOORS or 0) return { X = a.Id, Y = 0 } end
RerollCosts = { Boon = 1, Hammer = -1, ReuseIncrement = 1 }
function HeroHasTrait(id) return CurrentRun.Hero.TraitDictionary[id] ~= nil end
NAMELESS = {}
-- Some names are written just like their id, and the game gives the id back too when it has no name: HasDisplayName tells them apart.
SAME = { Champion = true }
function GetDisplayName(a) return (NAMELESS[a.Text] or SAME[a.Text]) and a.Text or "The " .. a.Text end
function HasDisplayName(a) return not NAMELESS[a.Text] end
function IsBossDifficultyShrineUpgradeActive() return false end

function room(name, reward) CurrentRun.CurrentRoom = { Name = name, RoomSetName = "N", ChosenRewardType = reward, Encounter = {} } end
function take(id) table.insert(CurrentRun.Hero.Traits, { Name = id, Rarity = "Common", Slot = TraitData[id].Slot }) end
function run()
	CurrentRun = { BannedTraits = {}, LootTypeHistory = {}, Hero = { Health = 50, MaxHealth = 100, Mana = 1, MaxMana = 2, LastStands = {}, MaxLastStands = 0, Weapons = {}, Traits = {}, TraitDictionary = {} } }
	room("A_Room", "Boon")
end
-- Opens the screen with the choices of one source, each on its button. `data` is what the game puts behind the first.
function offer(source, options, data)
	source.UpgradeOptions = options
	local screen = { Name = "UpgradeChoice", Source = source, UpgradeButtons = {} }
	for i in ipairs(options) do screen.UpgradeButtons[i] = { Data = i == 1 and data or nil } end
	ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice = screen, screen
end
function closeOffer() ScreenAnchors.ChoiceScreen, ActiveScreens.UpgradeChoice = nil, nil end
