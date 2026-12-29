-- Runs the exporter against the player's own copy of the game's scripts, which are never part of this repo.
--   lua shipped_data_test.lua <package folder> <Content/Scripts folder> <output file>
-- Writes the emitted lines, and prints one "HELD<tab>ids<tab>boons whose requirements are met" row per random
-- set of boons, for compare_rules.py to check with a separate reading of the rules.
local here, scripts, output = arg[1], arg[2], arg[3]
local open, clock, real = io.open, os.clock, print
local E = dofile(here .. "/tests/engine.lua")
local seen = {}

-- The game's scripts get no files and no commands.
io, package, require, dofile, loadfile = nil, nil, nil, nil, nil
os = { time = function() return 1766870000 end, clock = clock }

local function nothing() end
setmetatable(_G, { __index = function(_, key) seen[key] = true return nil end })
function Import(name)
	if seen["file " .. name] then return end
	seen["file " .. name] = true
	local file = open(scripts .. "/" .. name, "rb")
	if not file then error("no script " .. name) end
	local source = file:read("*a"):gsub("^\239\187\191", "")
	file:close()
	local chunk = assert((loadstring or load)(source, "@" .. name))
	-- engine functions called while loading do nothing
	for _ = 1, 400 do
		local ok, problem = pcall(chunk)
		if ok then return end
		local missing = tostring(problem):match("global '([%w_]+)'")
		if not missing then error(name .. ": " .. tostring(problem)) end
		rawset(_G, missing, nothing)
	end
	error("too many missing functions in " .. name)
end
Using = nothing
local keepThread, keepWait = thread, waitScreenTime
math.randomseed(7)
function GetTime() return clock() end
Import("RoomManager.lua")
thread, waitScreenTime = keepThread, keepWait
print = E.print
SaveIgnores = rawget(_G, "SaveIgnores") or {}
E.handlers = {}

function GetDisplayName(a) return "Name of " .. tostring(a.Text) end
function HasDisplayName() return true end
function GetLanguage() return "en" end
function GetLocation(a) return { X = a.Id, Y = 0 } end
function IsScreenOpen(name) return ActiveScreens[name] ~= nil end
function GetNumMetaUpgrades() return E.heat or 0 end
local gameEligible = IsGameStateEligible
function IsGameStateEligible() return true end
ActiveScreens, ScreenAnchors, OfferedExitDoors, ActiveEnemies = {}, {}, {}, {}

GameState = { RunHistory = {}, MetaUpgradesSelected = {}, TextLinesRecord = {}, LootPickups = {}, LastWeaponUpgradeData = {} }
for loot in pairs(LootData) do GameState.LootPickups[loot] = 1 end
local hero = { Health = 50, MaxHealth = 50, Traits = {}, Weapons = { SwordWeapon = true }, LastStands = {}, MaxLastStands = 3 }
CurrentRun = { Hero = hero, Money = 100, RunDepthCache = 3, NumRerolls = 1, LootTypeHistory = {},
	CurrentRoom = { Name = "A_Boss01", RoomSetName = "Tartarus" } }
CurrentDeathAreaRoom = nil

-- A picture of the data tables, to prove that looking changes nothing.
local function picture()
	local parts, done = {}, {}
	local function walk(value, path)
		if type(value) ~= "table" then parts[#parts + 1] = path .. "=" .. tostring(value) return end
		if done[value] then return end
		done[value] = true
		for k, v in pairs(value) do walk(v, path .. "." .. tostring(k)) end
	end
	for _, name in ipairs({ "TraitData", "LootData", "BoonInfoScreenData", "EnemyData", "WeaponUpgradeData", "GameState", "CurrentRun" }) do walk(_G[name], name) end
	table.sort(parts)
	return table.concat(parts, "\n")
end
local before = picture()
local globals = {}
for k in pairs(_G) do globals[k] = true end

Import = nothing
do
	local file = assert(open(here .. "/game/HadesDS/Exporter.lua", "rb"))
	local source = file:read("*a")
	file:close()
	assert((loadstring or load)(source, "@Exporter.lua"))()
end
local all = {}
local function take()
	local lines = E.take()
	for _, line in ipairs(lines) do all[#all + 1] = line end
	return lines
end
E.fire("load")
E.run(6)
take()
assert(picture() == before, "the exporter changed the game's tables")
for k in pairs(_G) do assert(globals[k], "a new global: " .. tostring(k)) end

-- Every curse Chaos can give, with the numbers the game's own code works out, must get its line.
do
	random, randomint = function() return 0.5 end, function(a, b) return math.floor((a + b) / 2) end
	local curses = LootData.TrialUpgrade.TemporaryTraits
	assert(#curses > 5)
	for _, id in ipairs(curses) do
		local data = GetProcessedTraitData({ Unit = hero, TraitName = id, Rarity = "Common" })
		SetTraitTextData(data)
		ActiveScreens.BoonMenu = {}
		ScreenAnchors.ChoiceScreen = { Components = { PurchaseButton1 = { Data = data, LootData = { Name = "TrialUpgrade", UpgradeOptions = {
			{ ItemName = LootData.TrialUpgrade.PermanentTraits[1], SecondaryItemName = id, Rarity = "Common" } } } } } }
		E.run(0.15)
		local line = assert(E.newest("offer", take()), "no offer for " .. id)
		real("CURSE\t" .. id .. "\t" .. assert(line:match('"curseText":"([^"]+)"'), "no words for " .. id))
	end
	ActiveScreens.BoonMenu, ScreenAnchors.ChoiceScreen = nil, nil
	E.run(0.3)
	take()
end

-- random sets of boons -> the page's and the game's idea of what is unlocked
local ids = {}
for _, loot in pairs(LootData) do
	for id in pairs(not loot.DebugOnly and loot.TraitIndex or {}) do
		if TraitData[id] then ids[#ids + 1] = id end
	end
end
table.sort(ids)
for i = #ids, 2, -1 do if ids[i] == ids[i - 1] then table.remove(ids, i) end end
for _ = 1, 400 do
	hero.Traits = {}
	local held = {}
	for i = 1, math.random(2, 12) do
		local id = ids[math.random(#ids)]
		if not held[id] then
			held[id] = true
			local t = {}
			for k, v in pairs(TraitData[id]) do t[k] = v end
			t.Name, t.Rarity = id, "Epic"
			hero.Traits[#hero.Traits + 1] = t
		end
	end
	E.run(0.7)
	local line = assert(E.newest("run", take()), "no run message")
	local names, open_ = {}, {}
	for id in pairs(held) do names[#names + 1] = id end
	for id in line:match('"eligible":(%b{})'):gmatch('"([%w_]+)":true') do open_[#open_ + 1] = id end
	real("HELD\t" .. table.concat(names, ",") .. "\t" .. table.concat(open_, ","))
end

-- the game's own test must accept what it is given, whatever it answers
do
	local kinds = {}
	for id in pairs(BoonInfoScreenData.TraitRequirementsDictionary) do
		for key, value in pairs(TraitData[id] or {}) do
			if type(key) == "string" and key:find("^Required") then kinds[key .. "=" .. type(value)] = (kinds[key .. "=" .. type(value)] or 0) + 1 end
		end
	end
	local text = {}
	for key, n in pairs(kinds) do text[#text + 1] = key .. " x" .. n end
	table.sort(text)
	real("NOTE\tconditions on these boons: " .. table.concat(text, ", "))
end
IsGameStateEligible = gameEligible
local silent = {}
for id in pairs(BoonInfoScreenData.TraitRequirementsDictionary) do
	hero.Traits = {}
	for _, key in ipairs({ "OneOf", "TwoOf" }) do
		for _, need in ipairs(BoonInfoScreenData.TraitRequirementsDictionary[id][key] or {}) do hero.Traits[#hero.Traits + 1] = { Name = need, Icon = "x" } end
	end
	for _, set in ipairs(BoonInfoScreenData.TraitRequirementsDictionary[id].OneFromEachSet or {}) do hero.Traits[#hero.Traits + 1] = { Name = set[1], Icon = "x" } end
	E.run(0.7)
	if E.newest("run") == nil then silent[#silent + 1] = id end -- the same answer as the one before is not sent again
	take()
end
for _, line in ipairs(all) do assert(not line:find('"state":"stopped"', 1, true), line) end
real("NOTE\tno news after unlocking: " .. table.concat(silent, ", "))

-- every boss the game marks as one
IsGameStateEligible = function() return true end
for _, name in ipairs({ "Harpy", "Harpy2", "Harpy3", "HydraHeadImmortal", "Theseus", "Minotaur", "Hades" }) do
	for heat = 0, 4, 4 do
		E.heat = heat
		local e = {}
		for k, v in pairs(EnemyData[name] or {}) do e[k] = v end
		assert(EnemyData[name], "no enemy " .. name)
		for k, v in pairs({ Name = name, Health = e.MaxHealth, ObjectId = 1, CurrentPhase = e.Phases and 1 or nil }) do e[k] = v end
		ActiveEnemies = { [1] = e }
		E.run(0.7)
		real("BOSS\theat " .. heat .. "\t" .. tostring(E.newest("boss")) .. "\tIsBoss=" .. tostring(e.IsBoss) .. " bar=" .. tostring(e.UseBossHealthBar))
		take()
		ActiveEnemies = {}
		E.run(0.7)
		take()
	end
end
for _, line in ipairs(all) do
	local avg, max = line:match('"avgMs":([%d.]+),"maxMs":([%d.]+)')
	E.avg, E.max = math.max(E.avg or 0, tonumber(avg or 0)), math.max(E.max or 0, tonumber(max or 0))
end
real("NOTE\tslowest average look " .. E.avg .. " ms, slowest single look " .. E.max .. " ms on this computer")

-- The game's own functions draw their display; each part goes away alone, stays away through what they do, and comes back.
do
	local D = (function()
		local file = assert(open(here .. "/tests/display.lua", "rb"))
		local source = file:read("*a")
		file:close()
		return assert((loadstring or load)(source, "@display.lua"))()
	end)()
	-- The game's own thread() has hooks of the engine in it.
	thread = function(fn, ...) if fn ~= HideAfterDelay then keepThread(fn, ...) end end
	wait = keepWait
	ActiveScreens, ActiveEnemies = {}, {}
	ScreenAnchors = { ResourceAnchorIds = {}, ResourceDeltaIds = {}, ResourceShowing = { Gems = true }, ResourceOffsetYCache = {} }
	ScreenPresentationData = { ResourceRunningThreads = {}, ResourceFloating = {} }
	UIScriptsDeferred, ConfigOptionCache = {}, { ShowUIAnimations = true }
	GameState.Resources, GameState.Cosmetics, GameState.BadgeRank, GameState.Flags = { Gems = 5, MetaPoints = 7 }, {}, 1, {}
	GameState.HealthUI, GameState.SpentShrinePointsCache = {}, 0
	CurrentRun.EnemyUpgrades, CurrentRun.LootTypeHistory = {}, {}
	hero.RallyHealth, hero.SuperMeter, hero.SuperMeterLimit, hero.SuperCost = { Store = 0 }, 60, 100, 25
	hero.LastStands, hero.Traits, hero.TraitDictionary, hero.RecentTraits = { { Icon = "A" } }, {}, {}, {}
	ScreenHeight, ScreenWidth = 1080, 1920
	for _, name in ipairs({ "IsSuperValid", "HasUnlockedWrath", "HasUnlockedKeepsakes" }) do _G[name] = function() return true end end
	for _, name in ipairs({ "SetAnimation", "SetScale", "SetScaleX", "SetAnimationFrameTarget", "Attach", "AttachLua", "Move", "Teleport", "CreateAnimation", "SetColor", "SetThingProperty",
		"UpdateActiveShrinePoints", "ShowObjectivesUI", "UnzeroMouseTether", "ShowAmmoUI", "ShowGunUI", "IsSuperAvailable" }) do _G[name] = nothing end
	for _, id in ipairs({ "ZeusWeaponTrait", "PoseidonRangedTrait", "ZeusShoutTrait" }) do
		local t = {}
		for k, v in pairs(TraitData[id]) do t[k] = v end
		t.Name, t.Rarity = id, "Epic"
		hero.Traits[#hero.Traits + 1], hero.TraitDictionary[id] = t, { t }
	end
	local parts = { "money", "boons", "health" }
	local n = 0
	local function order(words) n = n + 1 D.order(n .. " " .. words) E.run(0.8) end
	ShowCombatUI()
	E.run(1)
	local before = {}
	for _, part in ipairs(parts) do before[part] = D.shown(part) assert(before[part] > 2, part .. " was not drawn: " .. before[part]) end
	for _, part in ipairs(parts) do
		order(part)
		local function check(when)
			for _, other in ipairs(parts) do
				local want = other == part and 0 or before[other]
				assert(D.shown(other) == want, part .. " hidden, " .. when .. ": " .. other .. " shows " .. D.shown(other) .. ", not " .. want)
			end
		end
		check("at once")
		ShowResourceUIs({ CombatOnly = true }) RecreateLifePips() UpdateHealthUI() UpdateSuperMeterUIReal() UpdateTraitNumber(hero.Traits[1])
		E.run(0.05)
		check("after changes")
		thread(PulseText, { ScreenAnchorReference = "HealthBack", ScaleTarget = 1.25, ScaleDuration = 0.1, HoldDuration = 0, PulseBias = 0.5 })
		thread(MoneyGainPresentation, 5, 5)
		E.run(0.4)
		check("after a hit and a gain")
		order("")
		for _, other in ipairs(parts) do assert(D.shown(other) >= before[other], part .. " back: " .. other .. " shows " .. D.shown(other) .. " of " .. before[other]) end
		ScreenAnchors.MoneyDelta = nil -- the "+5" of this round
	end
	real("NOTE\tthe game's own display: money " .. before.money .. ", boons " .. before.boons .. ", health " .. before.health .. " things; each part hides alone and comes back")
	take()
end
local file = assert(open(output, "w"))
file:write(table.concat(all, "\n"), "\n")
file:close()
E.fire("load")
E.run(1)
real("DONE")
