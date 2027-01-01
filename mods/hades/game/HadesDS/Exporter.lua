-- Hades bottom-screen companion: tells the second screen what is happening in the game.
--
-- It changes no game function, no run and no save, and works by looking, ten times a second. If the player chose
-- it in Setup, it also makes parts of the game's own display invisible while the page is there: see "Hiding".
-- What it finds is printed as one line of JSON per topic; HadesDS.exe passes those lines on. A long one is
-- printed in pieces, which HadesDS.exe joins.
-- packages/hades/src/protocol.ts describes the messages.
--
-- Three rules hold everywhere in this file:
--   * Only locals. The game saves every global it does not know, so one stray name would end up in the save.
--   * Everything that runs later goes through guard() or a pcall of its own, so a mistake here can never stop the game.
--   * Only plain reads and a few of the game's own look-ups. Nothing that rolls dice, caches or spawns.
--
-- The sampling loop, the menu tracking and the restart after a load follow ThorLive.lua from Underworld
-- Companion, Copyright (c) 2026 gbppimentel-dev, MIT licence: see licenses/underworld-companion-MIT.txt.

local VERSION = "0.1.7"
local TESTED_BUILD = "10929685" -- the Steam build whose scripts this was written against
local PREFIX = "HADESDS:"
local TICK = 0.1 -- seconds of screen time between looks
local MAX_FAILURES = 3
local REPEAT = 100 -- looks after which a topic that has not changed is sent again

local out = print
local session, seq = nil, 0
local last = {} -- topic -> the body last sent
local ticks, sentAt = 0, {} -- looks so far, and topic -> the look it was last sent in
local failures = {} -- part of the exporter -> errors in a row
local stopped = false
local loopSerial = 0
local menus = {} -- the game's own (not Lua) menus, innermost last
local profileReady = false
local me = {} -- marks this copy of the exporter

---------------------------------------------------------------------------------------------------
-- JSON. Every helper returns finished text or nil, and fields() leaves nils out, so an unknown value
-- is never sent as 0 or "", and lists and maps cannot be mixed up.

local ESCAPES = { ['"'] = '\\"', ['\\'] = '\\\\', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }

local function str(value)
	if type(value) ~= "string" or value == "" then return nil end
	return '"' .. value:gsub('[\1-\31\127"\\]', function(c)
		return ESCAPES[c] or string.format("\\u%04x", string.byte(c))
	end) .. '"'
end

local function num(value)
	if type(value) ~= "number" or value ~= value or value == math.huge or value == -math.huge then return nil end
	if value == math.floor(value) then return string.format("%.0f", value) end
	return (string.format("%.3f", value):gsub(",", "."):gsub("0+$", ""):gsub("%.$", "")) -- some locales write 0,5; 0.9998 becomes 1
end

local function int(value)
	if type(value) ~= "number" or value ~= value or value == math.huge or value == -math.huge then return nil end
	return string.format("%.0f", math.floor(value + 0.5))
end

local function flag(value)
	if value == nil then return nil end
	return value and "true" or "false"
end

-- fields("hp", int(5), "gold", nil) -> ,"hp":5
local function fields(...)
	local parts = {}
	for i = 1, select("#", ...), 2 do
		local key, value = select(i, ...)
		if value ~= nil then parts[#parts + 1] = ',"' .. key .. '":' .. value end
	end
	return table.concat(parts)
end

local function obj(...)
	return "{" .. fields(...):sub(2) .. "}"
end

local function list(values)
	return "[" .. table.concat(values, ",") .. "]"
end

local function strings(values)
	local parts = {}
	for _, value in ipairs(values) do parts[#parts + 1] = str(value) end
	return list(parts)
end

-- Sorted, because the order of pairs() is not stable and a changed order would look like news.
local function map(values)
	local keys, parts = {}, {}
	for key in pairs(values) do keys[#keys + 1] = key end
	table.sort(keys)
	for _, key in ipairs(keys) do parts[#parts + 1] = str(key) .. ":" .. values[key] end
	return "{" .. table.concat(parts, ",") .. "}"
end

---------------------------------------------------------------------------------------------------
-- Sending

local PIECE = 4000 -- bytes; nobody knows how long a line the game's print takes

-- HadesDS.exe finds our text only at the start of a line, so each line first ends whatever the game left unfinished.
local function write(line)
	out("\n" .. line)
end

local function send(topic, body)
	seq = seq + 1
	sentAt[topic] = ticks
	local line = '{"t":"' .. topic .. '","v":1,"session":"' .. session .. '","seq":' .. int(seq) .. body .. "}"
	if #line <= PIECE then
		write(PREFIX .. line)
	else
		for at = 1, #line, PIECE do write("HADESDS+" .. line:sub(at, at + PIECE - 1)) end
		write("HADESDS=" .. int(#line))
	end
	-- Lua 5.2's print flushes by itself; this covers a build where it does not.
	if type(io) == "table" and io.stdout and io.stdout.flush then pcall(io.stdout.flush, io.stdout) end
end

local function sendIfNew(topic, body)
	if last[topic] == body then return end
	send(topic, body)
	last[topic] = body
end

-- Other output of the game can still run through one of our lines and spoil it. Without this, a lost "hello" would
-- leave the page waiting until the next start, and a lost "offer closed" would leave the offer on screen.
local function sendOldAgain()
	for _, topic in ipairs({ "hello", "gods", "context", "run", "doors", "offer", "boss" }) do
		if last[topic] and ticks - sentAt[topic] >= REPEAT then send(topic, last[topic]) end
	end
end

local function language()
	if type(GetLanguage) ~= "function" then return nil end
	local code = GetLanguage({})
	return type(code) == "string" and code or nil
end

local function hello(state, reason)
	local body = fields("game", str("hades"), "exporter", str(VERSION), "tested", str(TESTED_BUILD), "state", str(state),
		"reason", str(reason and reason:sub(1, 200)), "lang", str(language()), "lua", str(_VERSION))
	sendIfNew("hello", body)
	-- After any other state nothing more is sent, so this one is said twice in case the first is spoiled.
	if state ~= "ok" then send("hello", body) end
end

-- True while this is the newest copy of the exporter and it has not given up. Loading the file again makes
-- a new copy; the old one's loop and its menu handlers then find they are no longer current and do nothing.
local function live()
	return not stopped and type(SaveIgnores) == "table" and SaveIgnores.HadesDS == me
end

-- Runs one part of the exporter. After three errors in a row in any part, all of it stops for good:
-- a screen that says so is better than one that is quietly wrong.
local function guard(name, fn, ...)
	if not live() then return end
	local ok, problem = pcall(fn, ...)
	if ok then
		failures[name] = 0
		return
	end
	failures[name] = (failures[name] or 0) + 1
	if failures[name] >= MAX_FAILURES then
		pcall(hello, "stopped", name .. ": " .. tostring(problem))
		stopped = true
	end
end

---------------------------------------------------------------------------------------------------
-- Names and small look-ups

local names = {}

local function text(id)
	if type(id) ~= "string" or id == "" then return nil end
	if names[id] ~= nil then return names[id] or nil end
	local name
	local known = type(HasDisplayName) == "function"
	if type(GetDisplayName) == "function" and (not known or HasDisplayName({ Text = id })) then
		name = GetDisplayName({ Text = id })
		if type(name) == "string" then
			name = name:gsub("{[^}]*}", ""):gsub("\\n", " "):gsub("%s+", " "):gsub("^ ", ""):gsub(" $", "")
			if name == "" or (name == id and not known) then name = nil end
		else
			name = nil
		end
	end
	names[id] = name or false
	return name
end

local function traitName(id)
	local def = TraitData[id]
	return text(def and def.CustomTitle or id) or text(id)
end

local SLOTS = { Melee = true, Secondary = true, Ranged = true, Rush = true, Shout = true }

local function slotOf(id)
	local def = TraitData[id]
	return def and SLOTS[def.Slot] and def.Slot or nil
end

local function kindOf(id)
	local def = TraitData[id]
	if not def then return nil end
	if def.IsDuoBoon then return "duo" end
	local levels = def.RarityLevels
	if type(levels) == "table" and levels.Legendary and not (levels.Common or levels.Rare or levels.Epic) then return "legendary" end
	return nil
end

-- The game files Duos under Legendary and only colours them differently.
local function rarityOf(id, rarity)
	local def = TraitData[id]
	return def and def.IsDuoBoon and "Duo" or rarity
end

-- "ZeusUpgrade" -> "Zeus". Hammers, Poms and unfinished entries are marked DebugOnly and are no gods.
local function godKey(loot)
	local def = type(loot) == "string" and LootData[loot]
	if not def or def.DebugOnly then return nil end
	if loot == "TrialUpgrade" then return "Chaos" end
	return loot:match("^(.+)Upgrade$")
end

local function lootNames()
	local result = {}
	for loot in pairs(LootData) do
		if godKey(loot) then result[#result + 1] = loot end
	end
	table.sort(result)
	return result
end

local function count(value)
	local n = 0
	for _ in pairs(value or {}) do n = n + 1 end
	return n
end

-- The hero's traits in the order they were gained. ipairs would stop at a gap, if there ever is one.
local function heroTraits(hero)
	local keys, result = {}, {}
	for key in pairs(hero.Traits or {}) do
		if type(key) == "number" then keys[#keys + 1] = key end
	end
	table.sort(keys)
	for _, key in ipairs(keys) do
		local trait = hero.Traits[key]
		if type(trait) == "table" and trait.Name then result[#result + 1] = trait end
	end
	return result
end

local function heroHasValue(hero, property)
	for _, trait in pairs(hero.Traits or {}) do
		if type(trait) == "table" and trait[property] ~= nil then return true end
	end
	return false
end

---------------------------------------------------------------------------------------------------
-- Where the player is

-- A map without a room of the run or the house is the backdrop of the title screen. The game itself tells its
-- maps apart this way. Unknown (no name, no tables) counts as playing, so that a doubt never blanks the page.
local function isTitle(map)
	return type(map) == "string" and map ~= "" and type(RoomData) == "table" and type(DeathLoopData) == "table"
		and RoomData[map] == nil and DeathLoopData[map] == nil
end

-- After quitting to the title screen the game keeps the old run in memory, so that alone says nothing.
local function inMenu()
	local top = menus[#menus]
	return not profileReady or not GameState or not CurrentRun or not CurrentRun.Hero
		or top == "MainMenuScreen" or top == "ProfileScreen" or type(GetMapName) == "function" and isTitle(GetMapName({}))
end

local function inRun()
	return not inMenu() and CurrentDeathAreaRoom == nil and not CurrentRun.Hero.IsDead and CurrentRun.CurrentRoom ~= nil
end

-- The Lua menu that is open. Several can be; the boon list is the one the page has a use for.
local function openScreen()
	local open = not inMenu() and ActiveScreens or {}
	if open.TraitTrayScreen then return "TraitTrayScreen" end
	local result = {}
	for name in pairs(open) do
		if type(name) == "string" then result[#result + 1] = name end
	end
	table.sort(result)
	return result[1]
end

---------------------------------------------------------------------------------------------------
-- Hiding parts of the game's own display. The game draws and moves them as ever; we only make what it drew
-- invisible, again and again, because the game shows them again after every pause, hit and gain. So nothing that
-- reads them misses anything, and showing them again is one step.
-- HadesDS.exe says what to hide in a small file that names known words only, and removes it when the link is lost.

local ORDERS = { "HadesDS-hide.lua", "../HadesDS-hide.lua" } -- the game's folder, seen from there and from x64
local PARTS = { "money", "boons", "health" }
local SILENCE = 110 -- looks without a new order, then everything is shown again: 11 to 15 s, as a look can take a third longer
local wished, invisible = {}, {} -- part -> true
local order, orderAt, hideErrors, hidingOff, hideSerial, hiding = nil, 0, 0, false, 0, false

-- The file is one text in Lua's own writing. It gets nothing to call, and its words are compared, never run.
local function readOrder()
	if type(loadfile) ~= "function" then return nil end
	for _, path in ipairs(ORDERS) do
		local chunk = loadfile(path, "t", {})
		if chunk then
			local ok, words = pcall(chunk)
			return ok and type(words) == "string" and #words < 100 and words or nil
		end
	end
end

-- What the part is drawn with now: things, and those among them with text. `showing` leaves out what the game itself hides.
local DRAWN = {
	money = function(things, texts, showing)
		local a = ScreenAnchors
		for _, key in ipairs({ "MoneyIcon", "Reroll" }) do
			things[#things + 1] = a[key]
			texts[#texts + 1] = a[key]
		end
		for name, id in pairs(a.ResourceAnchorIds or {}) do
			if not showing or a.ResourceShowing[name] then things[#things + 1] = id end -- their text goes with them
		end
		if showing then return end -- the "+5" beside a number comes back with the next one
		texts[#texts + 1] = a.MoneyDelta
		for _, id in pairs(a.ResourceDeltaIds or {}) do texts[#texts + 1] = id end
	end,
	-- The column of slots. The keepsake, a companion, and boons without a slot, some of which run out, are not all on the page.
	boons = function(things, texts)
		local a = ScreenAnchors
		things[#things + 1] = a.TraitBacking
		for i, id in pairs(a.TraitPlaceholderIcons or {}) do
			things[#things + 1] = id
			things[#things + 1] = (a.TraitPlaceholderFrames or {})[i]
		end
		for _, trait in pairs(CurrentRun.Hero.Traits or {}) do
			if type(trait) == "table" and trait.AnchorId and SLOTS[trait.Slot] then
				for _, key in ipairs({ "AnchorId", "TraitIconOverlay", "TraitActiveOverlay", "TraitInfoCardId" }) do things[#things + 1] = trait[key] end
				texts[#texts + 1] = trait.AnchorId
				texts[#texts + 1] = trait.TraitInfoCardId
			end
		end
	end,
	health = function(things, texts)
		local a = ScreenAnchors
		for _, key in ipairs({ "HealthBack", "HealthRally", "HealthFill", "HealthFlash", "BadgeId", "SuperMeterIcon", "SuperMeterCap", "SuperMeterHint" }) do
			things[#things + 1] = a[key]
		end
		for _, key in ipairs({ "LifePipIds", "SuperPipIds", "SuperPipBackingIds" }) do
			for _, id in pairs(a[key] or {}) do things[#things + 1] = id end
		end
		texts[#texts + 1] = a.HealthBack
		texts[#texts + 1] = a.SuperMeterIcon
	end,
}

-- The pulse at low health and the flash of healing are pictures of their own, laid over the bar, and do not follow its opacity.
local PULSES = { HealthBarLowPulseA = "HealthBack", HealthBarLowPulseB = "HealthBack", HealthBarFlash = "HealthFlash", LastStandHealthBarRefillFlare = "HealthFlash" }

local function paint(part, opacity)
	if part == "health" and opacity == 0 then
		for name, key in pairs(PULSES) do
			if ScreenAnchors[key] then StopAnimation({ Name = name, DestinationId = ScreenAnchors[key], PreventChain = true }) end
		end
	end
	local things, texts = {}, {}
	DRAWN[part](things, texts, opacity == 1)
	if #things > 0 then SetAlpha({ Ids = things, Fraction = opacity, Duration = 0 }) end
	for _, id in ipairs(texts) do ModifyTextBox({ Id = id, FadeTarget = opacity, FadeDuration = 0, AutoSetDataProperties = false }) end
end

-- The game's boon list lies over the column and belongs with it.
local function hides(part)
	return wished[part] and not (part == "boons" and ActiveScreens and ActiveScreens.TraitTrayScreen) or false
end

-- At low health and with every healing the game makes those pictures and lights the number up, for a frame before we
-- can take them away. So while the health is hidden, and only then, it leaves out just these.
local skips = {
	PulseText = function(args) return args.ScreenAnchorReference == "HealthBack" end,
	CreateAnimation = function(args) return PULSES[args.Name] and args.DestinationId and args.DestinationId == ScreenAnchors[PULSES[args.Name]] end,
}
local games, ours = {}, {}
for name, skip in pairs(skips) do
	ours[name] = function(args, ...)
		if invisible.health and type(args) == "table" and skip(args) then return end
		return games[name](args, ...)
	end
end
local function quieten(on)
	for name, quiet in pairs(ours) do
		if on and _G[name] ~= quiet and type(_G[name]) == "function" then
			games[name], _G[name] = _G[name], quiet
		elseif not on and _G[name] == quiet then
			_G[name] = games[name]
		end
	end
end

local function repaint()
	for _, part in ipairs(PARTS) do
		if hides(part) then
			invisible[part] = true
			paint(part, 0)
		elseif invisible[part] then
			invisible[part] = nil
			paint(part, 1)
		end
	end
	quieten(invisible.health)
end

local function showAll()
	wished = {}
	for _, part in ipairs(PARTS) do
		if invisible[part] then pcall(paint, part, 1) end
		invisible[part] = nil
	end
	quieten(false)
end

-- Has its own count of errors: three in a row turn off the hiding, not the page.
local function tryRepaint()
	if hidingOff then return end
	if pcall(repaint) then
		hideErrors = 0
		return
	end
	hideErrors = hideErrors + 1
	if hideErrors >= MAX_FAILURES then
		hidingOff = true
		showAll()
	end
end

-- Every frame, or a number would blink with every hit. Runs only while something is hidden.
local function keepHidden(serial)
	while live() and serial == hideSerial and next(wished) do
		tryRepaint()
		waitScreenTime(0.01)
	end
	if serial == hideSerial then hiding = false end
end

local function follow()
	local words = readOrder()
	if words ~= order then order, orderAt = words, ticks end
	local parts = {}
	if words and not hidingOff and inRun() and ticks - orderAt < SILENCE then
		for _, part in ipairs(PARTS) do
			if (words .. " "):find(" " .. part .. " ", 1, true) then parts[part] = true end
		end
	end
	wished = parts
	tryRepaint()
	if next(wished) and not hiding then
		hiding, hideSerial = true, hideSerial + 1
		thread(keepHidden, hideSerial)
	end
end

local function hidden()
	local result = {}
	for _, part in ipairs(PARTS) do
		if wished[part] then result[#result + 1] = part end
	end
	return #result > 0 and strings(result) or nil
end

local function context()
	local paused = false
	for _, name in ipairs(menus) do
		if name == "PauseScreen" then paused = true end
	end
	sendIfNew("context", fields("where", str(inMenu() and "menu" or inRun() and "run" or "house"), "paused", flag(paused),
		"screen", str(openScreen()), "hidden", hidden()))
end

---------------------------------------------------------------------------------------------------
-- Rules: every god's boons and what they need. One god is read per look, so that no single frame does all
-- the work; when the last one is in, everything goes out as one message.

local rulesFor = nil -- the language the rules were sent in
local rulesNext = nil -- place in lootNames() to read next
local rulesTraits, rulesReq = {}, {}
local rulesBody, rulesAgain = nil, 0

local function met(loot)
	if ((GameState.LootPickups or {})[loot] or 0) > 0 then return true end
	return ((CurrentRun.LootTypeHistory or {})[loot] or 0) > 0
end

local function stringList(value)
	if type(value) ~= "table" then return nil end
	return strings(value)
end

local function requirement(id)
	local need = (BoonInfoScreenData.TraitRequirementsDictionary or {})[id]
	if not need then return nil end
	local sets
	if type(need.OneFromEachSet) == "table" then
		sets = {}
		for _, set in ipairs(need.OneFromEachSet) do sets[#sets + 1] = strings(set) end
		sets = list(sets)
	end
	-- need.Type is left out on purpose: it is a label for the game's own list and is wrong for some boons.
	local body = obj("OneOf", stringList(need.OneOf), "TwoOf", stringList(need.TwoOf), "OneFromEachSet", sets)
	return body ~= "{}" and body or nil
end

local function readGod(loot, loots)
	for id in pairs(LootData[loot].TraitIndex or {}) do
		local gods = {}
		for _, other in ipairs(loots) do
			if (LootData[other].TraitIndex or {})[id] then gods[#gods + 1] = godKey(other) end
		end
		-- A boon two gods share is read once, with the first of them.
		if TraitData[id] and gods[1] == godKey(loot) then
			local duo = #gods > 1
			rulesTraits[id] = obj("name", str(traitName(id)), "god", not duo and str(gods[1]) or nil, "gods", duo and strings(gods) or nil,
				"slot", str(slotOf(id)), "kind", str(kindOf(id)), "icon", str(TraitData[id].Icon))
			rulesReq[id] = requirement(id)
		end
	end
end

local function rules()
	if inMenu() then return end
	local loots = lootNames()
	local code = language() or ""
	if rulesFor ~= code then
		rulesFor, rulesNext, rulesTraits, rulesReq = code, 1, {}, {}
		names = {} -- they were in the old language
	end
	if rulesNext then
		if loots[rulesNext] then readGod(loots[rulesNext], loots) end
		rulesNext = rulesNext + 1
		if rulesNext <= #loots then return end
		rulesBody = fields("traits", map(rulesTraits), "req", map(rulesReq))
		rulesNext, rulesAgain = nil, 40
		send("rules", rulesBody)
	elseif rulesBody then
		-- Once more after half a minute, then every five: other output of the game may have run through a piece of it.
		rulesAgain = rulesAgain - 1
		if rulesAgain == 0 then
			send("rules", rulesBody)
			rulesAgain = 430
		end
	end
	local gods = {}
	for _, loot in ipairs(loots) do gods[godKey(loot)] = obj("name", str(text(loot)), "met", flag(met(loot))) end
	sendIfNew("gods", fields("gods", map(gods)))
end

---------------------------------------------------------------------------------------------------
-- Run

local function hasAnyOf(held, ids)
	for _, id in ipairs(ids) do
		if held[id] then return true end
	end
	return false
end

local function requirementMet(need, held)
	if need.OneOf and hasAnyOf(held, need.OneOf) then return true end
	if need.TwoOf then
		local seen, n = {}, 0
		for _, id in ipairs(need.TwoOf) do
			if held[id] and not seen[id] then seen[id], n = true, n + 1 end
		end
		if n >= 2 then return true end
	end
	if not need.OneFromEachSet then return false end
	for _, set in ipairs(need.OneFromEachSet) do
		if not hasAnyOf(held, set) then return false end
	end
	return true
end

local gates = {}

-- The boon's own conditions, without two that say nothing about this run: a chance to roll, which would
-- disturb the game's dice, and the kind of room the player happens to stand in.
local function gate(id)
	if not gates[id] then
		local copy = {}
		for key, value in pairs(TraitData[id]) do
			if type(key) == "string" and key:find("^Required") and key ~= "RequiredFalseRewardType" then copy[key] = value end
		end
		gates[id] = copy
	end
	return gates[id]
end

local function eligible(held)
	if type(IsGameStateEligible) ~= "function" then return nil end
	local result = {}
	for id, need in pairs(BoonInfoScreenData.TraitRequirementsDictionary or {}) do
		if kindOf(id) and not held[id] and requirementMet(need, held) then
			result[id] = flag(IsGameStateEligible(CurrentRun, gate(id)) and true or false)
		end
	end
	return map(result)
end

local WEAPONS = { "SwordWeapon", "SpearWeapon", "ShieldWeapon", "BowWeapon", "FistWeapon", "GunWeapon" }

local function weapon(hero)
	for _, id in ipairs(WEAPONS) do
		if (hero.Weapons or {})[id] then
			local index = ((GameState.LastWeaponUpgradeData or {})[id] or {}).Index or 1
			local row = ((WeaponUpgradeData or {})[id] or {})[index] or {}
			return id, row.TraitName or row.RequiredInvestmentTraitName
		end
	end
end

local ruled -- boons that belong to a god, so that `rules` has their name and icon

local function inRules(id)
	if not ruled then
		ruled = {}
		for loot, def in pairs(LootData) do
			if godKey(loot) then
				for boon in pairs(def.TraitIndex or {}) do ruled[boon] = true end
			end
		end
	end
	return ruled[id]
end

local FURIES = { A_Boss01 = { "BossHarpy1", "Harpy" }, A_Boss02 = { "BossHarpy2", "Harpy2" }, A_Boss03 = { "BossHarpy3", "Harpy3" } }

-- The page may only name a boss the player has met. Which Fury waits in Tartarus is open until her door is there;
-- each other region has just the one fight, that of Elysium under the name of Theseus.
local ONLY = { Asphodel = { "BossHydra", "HydraHeadImmortal" }, Elysium = { "BossTheseusAndMinotaur", "Theseus" }, Styx = { "BossHades", "Hades" } }

local function nextBoss(room)
	-- Once the fight is won there is no next one in this region.
	local where, fight = tostring(room.Name), room.Encounter or {}
	if where:find("_PostBoss") or where:find("_Boss%d") and (fight.Completed or fight.BossKillPresentation) then return nil end
	local seen = GameState.EncountersOccurredCache or {}
	local only = ONLY[room.RoomSetName]
	if only then return (seen[only[1]] or 0) > 0 and only[2] or nil end
	for _, door in pairs(OfferedExitDoors or {}) do
		local fury = door.ReadyToUse and door.Room and FURIES[door.Room.Name]
		if fury and (seen[fury[1]] or 0) > 0 then return fury[2] end
	end
end

-- Extreme Measures gives one more region its harder boss with each level, from the first region on.
local HARDER_FROM = { Tartarus = 1, Asphodel = 2, Elysium = 3, Styx = 4 }
local function harderBoss(room)
	local from = HARDER_FROM[room.RoomSetName]
	local level = from and type(GetNumMetaUpgrades) == "function" and GetNumMetaUpgrades("BossDifficultyShrineUpgrade")
	return type(level) == "number" and level >= from
end

local function run()
	if not inRun() then return sendIfNew("run", fields("active", flag(false))) end
	local hero, room = CurrentRun.Hero, CurrentRun.CurrentRoom
	local weaponId, aspect = weapon(hero)

	local levels, shown, held, called = {}, {}, {}, false
	for _, trait in ipairs(heroTraits(hero)) do
		held[trait.Name] = true
		if trait.AddShout then called = true end
		-- The same boon again is a level, not another boon. The aspect and God Mode have their own places.
		if not trait.Hidden and trait.Icon and trait.Name ~= aspect and trait.Name ~= "GodModeTrait" then
			if not levels[trait.Name] then shown[#shown + 1] = trait end
			levels[trait.Name] = (levels[trait.Name] or 0) + 1
		end
	end
	local traits = {}
	for _, trait in ipairs(shown) do
		local id, level = trait.Name, levels[trait.Name]
		local known = inRules(id)
		traits[#traits + 1] = obj("id", str(id), "rarity", str(rarityOf(id, trait.Rarity)), "level", level > 1 and int(level) or nil,
			"slot", str(slotOf(id)), "name", not known and str(traitName(id)) or nil, "icon", not known and str(trait.Icon) or nil)
	end

	local gods = {}
	for loot in pairs(CurrentRun.LootTypeHistory or {}) do
		if godKey(loot) then gods[#gods + 1] = godKey(loot) end
	end
	table.sort(gods)

	local limit = hero.SuperMeterLimit
	local boss = nextBoss(room)
	local call = called and type(hero.SuperMeter) == "number" and type(limit) == "number" and limit > 0 and hero.SuperMeter / limit or nil
	sendIfNew("run", fields("active", flag(true), "hp", int(hero.Health), "maxHp", int(hero.MaxHealth),
		"armor", (hero.HealthBuffer or 0) > 0 and int(hero.HealthBuffer) or nil, "call", num(call),
		"lives", hero.LastStands and int(count(hero.LastStands)) or nil, "maxLives", int(hero.MaxLastStands),
		"gold", int(CurrentRun.Money), "biome", str(room.RoomSetName), "biomeName", str(text(room.RoomSetName)),
		"depth", int(CurrentRun.RunDepthCache), "room", str(room.Name),
		"weapon", str(weaponId), "weaponName", str(text(weaponId)), "aspect", str(aspect), "aspectName", str(text(aspect)),
		"keepsake", str(GameState.LastAwardTrait), "traits", list(traits), "gods", strings(gods),
		"eligible", eligible(held), "nextBoss", str(boss), "nextBossHarder", boss and harderBoss(room) and "true" or nil, "rerolls", int(CurrentRun.NumRerolls)))
end

---------------------------------------------------------------------------------------------------
-- Doors. This mirrors CreateDoorRewardPreview in RoomPresentation.lua: what the door shows, no more.

local doorX = {}

-- Screen position from left to right. Doors do not move, so each is asked for once per map.
local function positionOf(id)
	if doorX[id] == nil then
		local place = type(GetLocation) == "function" and GetLocation({ Id = id })
		doorX[id] = type(place) == "table" and type(place.X) == "number" and place.X or false
	end
	return doorX[id] or math.huge
end

local function exit(door)
	local room = door.Room
	local reward, god, kind, hidden, icon, name, also
	local preview = not (door.HideRewardPreview or room.HideRewardPreview)
	if door.Name == "SecretDoor" then
		-- The gate shows nothing, but it looks like no other and always leads to Chaos.
		kind, reward, name = "chaos", "TrialUpgrade", text("TrialUpgrade")
		god = met("TrialUpgrade") and godKey("TrialUpgrade") or nil
	elseif door.Name == "ShrinePointDoor" then
		kind = "challenge"
	end
	if not preview then
		-- The door carries no picture at all: a plain way on, unless its looks say more.
		kind = kind or "exit"
	elseif room.NextRoomSet then
		kind = "rest"
	elseif heroHasValue(CurrentRun.Hero, "HiddenRoomReward") then
		hidden = true
	elseif room.ChosenRewardType == nil then
		kind = "story"
	else
		reward = room.ChosenRewardType
		local loot = reward == "Boon" and room.ForceLootName or godKey(reward) and reward or nil
		local fight = room.Encounter or {}
		if loot then
			god, icon, name = godKey(loot), LootData[loot].Icon, text(loot)
		elseif reward == "Devotion" and fight.LootAName and fight.LootBName then
			local a, b = fight.LootAName, fight.LootBName
			god, icon, name = godKey(a), LootData[a].Icon, text(a)
			also = list({ obj("reward", str(reward), "god", str(godKey(b)), "name", str(text(b)), "icon", str(LootData[b].Icon)) })
		else
			-- "GemDropRunProgress" is a better "GemDrop". Its own name, "Gemstones, Brilliant", reads like two rewards.
			icon, name = reward .. "Preview", text((reward:gsub("RunProgress$", ""))) or text(reward)
		end
		if reward == "Shop" then kind = "shop" end
	end
	-- The small skull beside the reward. A curse that hides the reward hides the skull too.
	local skull = preview and not hidden and ((room.RewardOverrides or {}).RewardPreviewIcon
		or (room.Encounter or {}).RewardPreviewIcon or room.RewardPreviewIcon) or nil
	if skull == "RoomElitePreview4" then
		kind = "boss"
	elseif skull == "RoomElitePreview2" then
		kind = kind or "miniboss"
	end
	return obj("id", num(door.ObjectId), "reward", str(reward), "god", str(god),
		"name", str(name), "icon", str(icon), "hidden", hidden and "true" or nil, "kind", str(kind), "elite", skull and "true" or nil, "also", also)
end

local function doors()
	local open = {}
	if inRun() then
		for _, door in pairs(OfferedExitDoors or {}) do
			if door.ReadyToUse and door.Room and type(door.ObjectId) == "number" then open[#open + 1] = door end
		end
		table.sort(open, function(a, b)
			local ax, bx = positionOf(a.ObjectId), positionOf(b.ObjectId)
			if ax ~= bx then return ax < bx end
			return a.ObjectId < b.ObjectId
		end)
	end
	local exits = {}
	for _, door in ipairs(open) do exits[#exits + 1] = exit(door) end
	sendIfNew("doors", fields("exits", list(exits)))
end

---------------------------------------------------------------------------------------------------
-- Offer: the three choices, once the game has drawn their buttons

local function eachTime(move)
	return function(d) return d.TooltipDamage and "Each " .. move .. " costs " .. int(d.TooltipDamage) .. " health" end
end

-- What a curse does, in few words. The game's scripts can look up its names but not its descriptions, so the words
-- are ours after them; the numbers are the ones on the button.
local CURSES = {
	ChaosCurseNoMoneyTrait = function() return "No Obols" end,
	ChaosCurseAmmoUseDelayTrait = function(d) return d.AmmoDropUseDelay and "Cast ammo comes back " .. num(d.AmmoDropUseDelay) .. " s later" end,
	ChaosCurseDeathWeaponTrait = function() return "Slain foes throw a bomb" end,
	ChaosCurseHiddenRoomReward = function() return "Doors hide their rewards" end,
	ChaosCurseDamageTrait = function(d) return d.TooltipDamageCurse and "You take " .. int(d.TooltipDamageCurse) .. "% more damage" end,
	ChaosCurseTrapDamageTrait = function(d) return d.TooltipDamageIncrease and "Traps hurt " .. int(d.TooltipDamageIncrease) .. "% more" end,
	ChaosCurseHealthTrait = function(d) return d.TooltipHealthCurse and int(math.abs(d.TooltipHealthCurse)) .. " less max health" end,
	ChaosCurseMoveSpeedTrait = function(d) return d.TooltipSpeed and "You move " .. int(math.abs(d.TooltipSpeed)) .. "% slower" end,
	ChaosCurseDashRangeTrait = function(d) return d.TooltipPenalty and "Dash " .. int(math.abs(d.TooltipPenalty)) .. "% shorter" end,
	ChaosCurseSpawnTrait = function(d) return d.TooltipSpawnMultiplier and int(d.TooltipSpawnMultiplier) .. "% more foes" end,
	ChaosCursePrimaryAttackTrait = eachTime("Attack"),
	ChaosCurseSecondaryAttackTrait = eachTime("Special"),
	ChaosCurseCastAttackTrait = eachTime("Cast"),
	ChaosCurseDashAttackTrait = eachTime("Dash"),
}

-- `data` is what the game put behind the button: for Chaos, the curse with its numbers rolled.
local function curseText(id, data)
	if not CURSES[id] or type(data) ~= "table" or data.Name ~= id then return nil end
	local effect = CURSES[id](data)
	local n = data.RemainingUses
	if not effect or type(n) ~= "number" then return effect or nil end
	return effect .. " for " .. int(n) .. (data.UsesAsRooms and " chamber" or " encounter") .. (n == 1 and "" or "s")
end

-- The game has a name for every pair: "Roiling Soul".
local function chaosName(item)
	local curse, blessing = traitName(item.SecondaryItemName), traitName(item.ItemName)
	return text("ChaosCombo_" .. item.SecondaryItemName .. "_" .. item.ItemName) or curse and blessing and curse .. " " .. blessing or blessing
end

-- Rerolls left, when this offer can be rerolled: the rule of CreateBoonLootButtons in UpgradeChoice.lua.
local function rerolls(loot)
	if type(IsMetaUpgradeSelected) ~= "function" or not IsMetaUpgradeSelected("RerollPanelMetaUpgrade") or loot.BlockReroll then return nil end
	local costs = RerollCosts or {}
	local cost = loot.Name == "WeaponUpgrade" and costs.Hammer or loot.Name ~= "WeaponUpgrade" and costs.Boon or -1
	if cost <= 0 then return nil end
	cost = cost + ((CurrentRun.CurrentRoom.SpentRerolls or {})[loot.ObjectId] or 0)
	return (CurrentRun.NumRerolls or 0) >= cost and CurrentRun.NumRerolls or nil
end

local function option(item, loot, hero, data)
	local id, curse = item.ItemName, item.SecondaryItemName
	local def = TraitData[id] or (ConsumableData or {})[id] or {}
	local have = 0
	for _, trait in ipairs(heroTraits(hero)) do
		if trait.Name == (item.TraitToReplace or id) then have = have + 1 end
	end
	local old, new
	if loot.StackOnly then
		old, new = have, have + (loot.StackNum or 1)
	elseif item.TraitToReplace and have > 1 then
		old, new = have, have -- an exchange keeps the level
	end
	-- The game rates a hammer upgrade "Common" inside, but shows no such word.
	local rarity = loot.Name ~= "WeaponUpgrade" and rarityOf(id, item.Rarity) or nil
	return obj("id", str(id), "name", str(curse and chaosName(item) or traitName(id)), "rarity", str(rarity), "slot", str(slotOf(id)),
		"icon", str(def.Icon), "replaces", str(item.TraitToReplace), "oldLevel", int(old), "level", int(new),
		"blocked", item.Blocked and "true" or nil,
		"curse", str(curse), "curseName", curse and str(traitName(curse)) or nil, "curseText", curse and str(curseText(curse, data)) or nil)
end

local function offer()
	local screen = not inMenu() and type(IsScreenOpen) == "function" and IsScreenOpen("BoonMenu") and ScreenAnchors and ScreenAnchors.ChoiceScreen
	local button = screen and screen.Components and screen.Components.PurchaseButton1
	local loot = button and button.LootData
	if not loot or not loot.UpgradeOptions then
		-- The screen opens a moment before its buttons; keep quiet until they are there.
		if not screen then sendIfNew("offer", fields("open", flag(false))) end
		return
	end
	local def = LootData[loot.Name] or {}
	local kind = loot.Name == "WeaponUpgrade" and "hammer" or loot.StackOnly and "pom" or def.TransformingTraits and "chaos"
		or godKey(loot.Name) and "boon" or "other"
	local options = {}
	for i, item in ipairs(loot.UpgradeOptions) do
		options[i] = option(item, loot, CurrentRun.Hero, (screen.Components["PurchaseButton" .. i] or {}).Data)
	end
	sendIfNew("offer", fields("open", flag(true), "source", str(loot.Name), "kind", str(kind), "god", str(godKey(loot.Name)),
		"name", str(text(loot.Name)), "options", list(options), "rerolls", int(rerolls(loot))))
end

---------------------------------------------------------------------------------------------------
-- Boss

-- Health shares at which the fight changes, from the boss's own list of stages. A stage that ends at 0
-- ends a health bar; a boss with several bars (Hades) has several such groups, and only the current one counts.
local function marks(enemy)
	local bars, bar = { {} }, 1
	for _, stage in ipairs(enemy.AIStages or {}) do
		local data = stage.AIData or {}
		if stage.SelectPactLevelAIStage and type(GetNumMetaUpgrades) == "function" and type(enemy[stage.SelectPactLevelAIStage]) == "table" then
			local choices = enemy[stage.SelectPactLevelAIStage]
			local heat = choices[GetNumMetaUpgrades(enemy.ShrineMetaUpgradeName)] or choices.Default or {}
			data = heat.AIData or data
		end
		local at = data.AIEndHealthThreshold
		local other = data.ThresholdOverrideIfInRoom
		if other and other.Room == CurrentRun.CurrentRoom.Name then at = other.Value end
		if type(at) == "number" then
			if at > 0 then
				bars[bar][#bars[bar] + 1] = num(at)
			else
				bar = bar + 1
				bars[bar] = {}
			end
		end
	end
	return list(bars[enemy.Phases and enemy.CurrentPhase or 1] or {})
end

-- The name over a boss's health bar. Some have another one for later meetings; the game picks it when it draws the bar, so from then on
-- it stays. It picks by chance among those that fit: with more than one, the plain name is used.
local barNames = setmetatable({}, { __mode = "k" })
local function barName(enemy)
	local id = barNames[enemy]
	if not id then
		local fits = {}
		for _, other in pairs(type(enemy.AltHealthBarTextIds) == "table" and enemy.AltHealthBarTextIds or {}) do
			local ok, yes = pcall(IsGameStateEligible, CurrentRun, other.Requirements)
			if ok and yes then fits[#fits + 1] = other.TextId end
		end
		id = #fits == 1 and fits[1] or enemy.HealthBarTextId
		if EnemyHealthDisplayAnchors and EnemyHealthDisplayAnchors[tostring(enemy.ObjectId) .. "back"] then barNames[enemy] = id end
	end
	local plain, short = text(enemy.HealthBarTextId), text(enemy.Name)
	local full = text(id) or plain or short
	-- The short one goes over the page. Another name altogether stays whole there.
	if full ~= plain and not (short and full:find(short, 1, true)) then short = full end
	return full, short
end

local function boss()
	local found = {}
	if inRun() then
		for _, enemy in pairs(ActiveEnemies or {}) do
			if type(enemy) == "table" and enemy.IsBoss and enemy.UseBossHealthBar and not enemy.IsDead
				and type(enemy.Health) == "number" and type(enemy.MaxHealth) == "number" and enemy.MaxHealth > 0 then
				found[#found + 1] = enemy
			end
		end
		table.sort(found, function(a, b)
			if a.MaxHealth ~= b.MaxHealth then return a.MaxHealth > b.MaxHealth end
			return (a.ObjectId or 0) < (b.ObjectId or 0)
		end)
	end
	local rows = {}
	for i = 1, math.min(#found, 4) do
		local enemy = found[i]
		local health = math.max(0, enemy.Health)
		local immune = next(enemy.InvulnerableFlags or {}) ~= nil or next(enemy.PersistentInvulnerableFlags or {}) ~= nil
		local full, short = barName(enemy)
		rows[i] = obj("id", str(enemy.Name), "name", str(full), "short", str(short), "hp", int(health), "maxHp", int(enemy.MaxHealth),
			"frac", num(math.min(1, health / enemy.MaxHealth)), "phase", enemy.Phases and int(enemy.CurrentPhase) or nil, "phases", int(enemy.Phases),
			"marks", marks(enemy), "immune", immune and "true" or nil)
	end
	sendIfNew("boss", fields("list", list(rows)))
end

---------------------------------------------------------------------------------------------------
-- The loop

-- Says so and stays off when the scripts are not the ones this was written against.
local function supported()
	for _, name in ipairs({ "TraitData", "LootData", "BoonInfoScreenData" }) do
		if type(_G[name]) ~= "table" then return false, "no " .. name end
	end
	for _, name in ipairs({ "IsScreenOpen", "IsGameStateEligible", "GetDisplayName" }) do
		if type(_G[name]) ~= "function" then return false, "no " .. name end
	end
	return true
end

local checked = false
local looks, spent, worst = 0, 0, 0

local function seconds()
	if type(GetTime) == "function" then
		local now = GetTime({})
		if type(now) == "number" then return now end
	end
	return type(os) == "table" and type(os.clock) == "function" and os.clock() or 0
end

-- The heartbeat also says what a look costs, so that can be read off the device.
local function beat()
	send("beat", fields("avgMs", looks > 0 and num(spent / looks * 1000) or nil, "maxMs", looks > 0 and num(worst * 1000) or nil))
	looks, spent, worst = 0, 0, 0
	sendOldAgain()
end

local function look(n)
	local began = seconds()
	ticks = ticks + 1
	if not checked then
		local ok, reason = supported()
		hello(ok and "ok" or "unsupported", reason)
		checked = true
		if not ok then stopped = true end
	end
	if n % 5 == 1 and not pcall(follow) then showAll() end
	guard("context", context)
	guard("offer", offer)
	if n % 2 == 0 then guard("doors", doors) end
	if n % 5 == 2 then guard("boss", boss) end
	if n % 5 == 0 then guard("run", run) end
	if rulesNext or n % 7 == 1 then guard("rules", rules) end
	if n % 17 == 0 then guard("beat", beat) end
	local took = seconds() - began
	looks, spent, worst = looks + 1, spent + took, math.max(worst, took)
end

local function loop(serial)
	local n = 0
	while live() and serial == loopSerial do
		n = n + 1
		guard("look", look, n)
		waitScreenTime(TICK)
	end
	if not live() then showAll() end
end

-- The game may drop waiting threads when it loads a map, so every load starts the loop again; the old
-- loop, if it is still there, sees a newer serial and ends.
local function restart()
	loopSerial = loopSerial + 1
	hiding, hideSerial = false, hideSerial + 1
	thread(loop, loopSerial)
end

-- The run is over for the page as soon as the title screen opens. Told at once, because the loop may stand still there.
local function tellMenu()
	context()
	if inMenu() then
		run()
		doors()
		offer()
		boss()
	end
end

local function closeMenu(name)
	for i = #menus, 1, -1 do
		if menus[i] == name then table.remove(menus, i) end
	end
end

local function start()
	if type(out) ~= "function" or type(SaveIgnores) ~= "table" or type(thread) ~= "function" or type(waitScreenTime) ~= "function" then return end
	-- SaveIgnores is the game's list of globals to leave out of the save, and is itself never saved. A mark
	-- in it is the one thing a second copy of this file can find without a global of our own.
	SaveIgnores.HadesDS = me
	local now = type(os) == "table" and type(os.time) == "function" and os.time() or 0
	session = string.format("%.0f", now) .. "-" .. (tostring(me):match("(%w+)$") or "0")

	for _, name in ipairs({ "PauseScreen", "MainMenuScreen", "ProfileScreen" }) do
		if type(OnMenuOpened) == "function" then
			OnMenuOpened({ name, function()
				guard("menu", function()
					closeMenu(name)
					if name ~= "PauseScreen" then
						profileReady = false
						closeMenu("PauseScreen") -- quitting leaves from there, and may not close it
					end
					menus[#menus + 1] = name
					tellMenu() -- at once: the game may stand still while a menu is open
				end)
			end })
		end
		if type(OnMenuCloseFinished) == "function" then
			OnMenuCloseFinished({ name, function()
				guard("menu", function()
					closeMenu(name)
					tellMenu()
				end)
			end })
		end
	end
	if type(OnAnyLoad) == "function" then
		OnAnyLoad({ function(args)
			guard("load", function()
				doorX, names = {}, {}
				if isTitle(type(args) == "table" and args.name) then
					-- The title screen loads a map too, before or after its menu opens. No save is loaded with it.
					profileReady = false
					closeMenu("PauseScreen")
					tellMenu()
				else
					menus, profileReady = {}, true
				end
				restart()
			end)
		end })
	end
	restart()
end

pcall(start)
