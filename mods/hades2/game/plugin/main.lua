-- Hades II companion for DroidDeck: sends what is happening in the run to the page on the bottom screen.
-- It changes nothing in the save. If the player chose it in Setup, it hides parts of the game's own display while the page is there.
-- Messages: packages/hades/src/protocol.ts in the companion's repository. MIT licence.

local VERSION = "0.1.7"
local TESTED_BUILD = "25481925" -- Steam build the field names were read from
local HOST, PORT = "127.0.0.1", tonumber(os.getenv("DROIDDECK_COMPANION_PORT") or "") or 27452
local TOKEN = os.getenv("DROIDDECK_COMPANION_TOKEN")

-- Without DroidDeck there is nobody to talk to, so the plugin does nothing at all.
if not TOKEN or TOKEN == "" then
	rom.log.info("DroidDeck companion: not started by DroidDeck, staying off")
	return
end

-- ------------------------------------------------------------------ log file
-- A short file in the game's folder, so one test shows how far things got. New at every start, never more than 200 lines.
local shipDir = type(_PLUGIN) == "table" and type(_PLUGIN.plugins_mod_folder_path) == "string"
	and _PLUGIN.plugins_mod_folder_path:match("^(.*)[\\/]ReturnOfModding[\\/]") or nil
local logPath = shipDir and shipDir .. "/ReturnOfModding/HadesDS-log.txt"
local started, logLines, waiting, urgent = os.time(), 0, {}, false
-- Writing a file can hold the game up, so lines wait here until flushLog finds a quiet moment. A warning does not wait.
local function log(text, warn)
	if logLines >= 200 then return end
	logLines = logLines + 1
	waiting[#waiting + 1] = { string.format("%5ds  %s\n", os.time() - started, text), warn }
	urgent = urgent or warn or false
end
local logMode = "w"
local function flushLog()
	local lines = {}
	for i, l in ipairs(waiting) do
		pcall(l[2] and rom.log.warning or rom.log.info, "DroidDeck companion:" .. l[1]:sub(1, -2))
		lines[i] = l[1]
	end
	waiting, urgent = {}, false
	if not logPath then return end
	local ok, file = pcall(io.open, logPath, logMode)
	if not ok or not file then logPath = nil; return end
	logMode = "a"
	file:write(table.concat(lines))
	file:close()
end

-- The Steam build that is installed, from Steam's own note beside the game's folder.
local function installedBuild()
	if not shipDir then return nil end
	local ok, file = pcall(io.open, shipDir .. "/../../../appmanifest_1145350.acf", "r")
	if not ok or not file then return nil end
	local text = file:read(20000) or ""
	file:close()
	return text:match('"buildid"%s+"(%d+)"')
end
local gameBuild = installedBuild()
log("version " .. VERSION .. " loaded, game build " .. (gameBuild or "unknown") .. ", tested with " .. TESTED_BUILD .. ", port " .. PORT)
flushLog()

local socket = rom.socket or require("socket")
local now = socket.gettime
local floor, concat, insert, sort = math.floor, table.concat, table.insert, table.sort
local type, pairs, ipairs, tostring, pcall = type, pairs, ipairs, tostring, pcall

local function G() return rom.game end

-- ------------------------------------------------------------------ JSON
-- Lists are marked with L{}, so an empty list never turns into an object.
local LIST = {}
local function L(t) return setmetatable(t or {}, LIST) end
local escapes = { ['"'] = '\\"', ["\\"] = "\\\\", ["\n"] = "\\n", ["\r"] = "\\r", ["\t"] = "\\t" }
local function quote(s)
	return '"' .. s:gsub('[%c"\\]', function(c) return escapes[c] or string.format("\\u%04x", c:byte()) end) .. '"'
end
local function encode(v)
	local t = type(v)
	if t == "string" then return quote(v) end
	if t == "boolean" then return v and "true" or "false" end
	if t == "number" then
		if v ~= v or v == math.huge or v == -math.huge then return "null" end
		if v == floor(v) and v > -1e15 and v < 1e15 then return string.format("%d", v) end
		return (string.format("%.4g", v):gsub(",", "."))
	end
	if t ~= "table" then return "null" end
	local out = {}
	if getmetatable(v) == LIST then
		for i = 1, #v do out[i] = encode(v[i]) end
		return "[" .. concat(out, ",") .. "]"
	end
	-- Sorted keys, so an unchanged state gives the same text and is not sent again.
	local keys = {}
	for k in pairs(v) do keys[#keys + 1] = tostring(k) end
	sort(keys)
	for i, k in ipairs(keys) do
		local x = v[k]
		if x == nil then x = v[tonumber(k)] end
		out[i] = quote(k) .. ":" .. encode(x)
	end
	return "{" .. concat(out, ",") .. "}"
end

-- ------------------------------------------------------------------ messages
local session = tostring(floor(now() * 1000))
local seq = 0
local function line(topic, body)
	seq = seq + 1
	local text = encode(body)
	return '{"t":' .. quote(topic) .. ',"v":1,"session":"' .. session .. '","seq":' .. seq .. (text == "{}" and "}" or "," .. text:sub(2)) .. "\n"
end

local TOPICS = { "rules", "gods", "context", "run", "doors", "offer", "boss" } -- replay order after hello
local latest, latestText, dirty = {}, {}, {}
local function publish(topic, body)
	local text = encode(body)
	if latestText[topic] == text then return end
	latestText[topic] = text
	latest[topic] = line(topic, body)
	dirty[topic] = true
end

local state, stateReason = "ok", nil
local function hello()
	return line("hello", { game = "hades2", build = gameBuild, tested = TESTED_BUILD, exporter = VERSION, state = state, reason = stateReason })
end

-- ------------------------------------------------------------------ the link
-- Never blocks. A line that was only partly accepted is always finished before anything newer goes out.
local conn, connecting, connectedAt, retryAt = nil, nil, 0, 0
local pending, offset, queue, queueAt, queueEnd = nil, 0, {}, 1, 0
local rulesReady = false
local connects, refused = 0, false
local inbox, skipping, listenAt = "", false, 0
local showAll -- brings back what is hidden on the game's screen; defined below

local function drop(wait)
	showAll()
	inbox, skipping = "", false
	if conn then
		pcall(conn.close, conn)
		log("connection closed")
	elseif connecting and not refused then
		refused = true
		log("nobody listens on port " .. PORT .. " yet, trying again every 2 seconds")
	end
	if connecting then pcall(connecting.close, connecting) end
	conn, connecting, pending, offset, queue, queueAt, queueEnd = nil, nil, nil, 0, {}, 1, 0
	retryAt = now() + (wait or 2)
end

-- The end is counted: sent lines leave holes at the front, and # cannot be trusted with those.
local function push(text) queueEnd = queueEnd + 1; queue[queueEnd] = text end

local function onConnected()
	conn, connecting = connecting, nil
	connectedAt = now()
	pcall(conn.setoption, conn, "tcp-nodelay", true)
	connects = connects + 1
	if connects <= 20 then log("connected to DroidDeck") end
	push(TOKEN .. "\n")
	push(hello())
	-- A page that was just opened knows nothing: the latest of every topic again.
	dirty = {}
	for topic in pairs(latest) do dirty[topic] = true end
end

local function connect(t)
	if not connecting then
		if t < retryAt then return end
		local c = socket.tcp()
		if not c then retryAt = t + 5; return end
		c:settimeout(0)
		connecting, connectedAt = c, t
		if c:connect(HOST, PORT) then onConnected() end
		return
	end
	local _, writable = socket.select(nil, { connecting }, 0)
	if writable and writable[1] then
		if connecting:getpeername() then onConnected() else drop(2) end
	elseif t - connectedAt > 3 then
		drop(2)
	end
end

local function nextLine()
	if queueAt <= queueEnd then
		local text = queue[queueAt]
		queue[queueAt] = nil
		queueAt = queueAt + 1
		return text
	end
	for _, topic in ipairs(TOPICS) do
		if dirty[topic] then dirty[topic] = nil; return latest[topic] end
	end
end

local function pump()
	for _ = 1, 8 do -- a bounded amount of work per frame
		if not pending then
			pending, offset = nextLine(), 0
			if not pending then return end
		end
		local last, err, partial = conn:send(pending, offset + 1)
		if last then
			offset = last
			if offset >= #pending then pending, offset = nil, 0 end
		else
			if partial and partial > offset then offset = partial end
			if offset >= #pending then pending, offset = nil, 0 end
			if err ~= "timeout" then drop(2) end
			return
		end
	end
end

-- What the page says: whole lines, at most 512 bytes per call. A line that never ends is thrown away.
local function listen(hear)
	local data, err, partial = conn:receive(512)
	inbox = inbox .. (data or partial or "")
	local at = inbox:find("\n", 1, true)
	while at do
		if not skipping then hear(inbox:sub(1, at - 1)) end
		inbox, skipping = inbox:sub(at + 1), false
		at = inbox:find("\n", 1, true)
	end
	if #inbox > 1024 then inbox, skipping = "", true end
	return err ~= "closed"
end

-- ------------------------------------------------------------------ names
local names = {}
local function clean(s)
	s = s:gsub("%b{}", ""):gsub("\\n", " "):gsub("%s+", " "):gsub("^%s+", ""):gsub("%s+$", "")
	return s ~= "" and s or nil
end
local function name(id)
	if type(id) ~= "string" then return nil end
	local known = names[id]
	if known ~= nil then return known or nil end
	local ok, text = pcall(G().GetDisplayName, { Text = id })
	text = ok and type(text) == "string" and clean(text) or nil
	-- The game gives the id back when it has no text, but some names are written just like their id.
	if text == id then
		local asked, has = pcall(G().HasDisplayName, { Text = id })
		if not (asked and has) then text = nil end
	end
	names[id] = text or false
	return text
end

local function godKey(loot)
	if type(loot) ~= "string" then return nil end
	if loot == "TrialUpgrade" then return "Chaos" end
	if loot == "SpellDrop" then return "Selene" end
	return loot:match("^(%u%l+)Upgrade$") and loot ~= "WeaponUpgrade" and loot ~= "StackUpgrade" and loot:match("^(%u%l+)Upgrade$")
		or loot:match("^NPC_(%u%l+)") or nil
end

-- ------------------------------------------------------------------ rules, a few boons per frame
local traitGods, known = {}, {}
local rulesWork

local function traitInfo(id)
	local t = G().TraitData and G().TraitData[id]
	if not t then return nil end
	local gods = traitGods[id] or {}
	local info = { name = name(t.CustomTitle or id), icon = type(t.Icon) == "string" and t.Icon or nil }
	if type(t.Slot) == "string" then info.slot = t.Slot end
	if t.IsDuoBoon then
		info.kind = "duo"
		local list = L()
		for g in pairs(gods) do list[#list + 1] = g end
		sort(list)
		info.gods = list
	else
		info.god = next(gods)
		if t.IsElementalTrait then info.kind = "elemental"
		elseif t.RarityLevels and t.RarityLevels.Legendary and not t.IsHammerTrait then info.kind = "legendary" end
	end
	if type(t.Elements) == "table" and #t.Elements == 1 then info.el = t.Elements[1] end
	return info
end

local function stringList(t)
	local out = L()
	for _, x in ipairs(t) do if type(x) == "string" then out[#out + 1] = x end end
	return out
end

local function requirement(r)
	local out = {}
	if r.OneOf then out.OneOf = stringList(r.OneOf) end
	if r.TwoOf then out.TwoOf = stringList(r.TwoOf) end
	if r.OneFromEachSet then
		out.OneFromEachSet = L()
		for _, set in ipairs(r.OneFromEachSet) do insert(out.OneFromEachSet, stringList(set)) end
	end
	return next(out) and out or nil
end

local function godMet(loot)
	local s = G().GameState
	if not s then return false end
	local god = godKey(loot)
	return (s.UseRecord and (s.UseRecord[loot] or 0) > 0) or (s.TextLinesRecord and god and s.TextLinesRecord[god .. "FirstPickUp"] ~= nil) or false
end

local godLoots = {}
local function godsPart()
	local gods = {}
	for loot, god in pairs(godLoots) do gods[god] = { name = name(loot) or god, met = godMet(loot) and true or false } end
	return gods
end

-- The work is cut into steps of one god, a few requirements or a few boons, one step per frame. Tables are only walked for
-- their keys here; what is in them is read step by step.
local function keysOf(t) local out = {} for k in pairs(t) do out[#out + 1] = k end return out end

local function language()
	local ok, code = pcall(G().GetLanguage, {})
	return ok and type(code) == "string" and code or nil
end

local namesFor -- the language the names were read in
local function startRules()
	local g = G()
	namesFor, names = language(), {}
	local info = g.ScreenData and g.ScreenData.BoonInfo
	if not info or not info.TraitDictionary or not g.TraitRequirements or not g.LootData or not next(g.TraitRequirements) then return false end
	rulesWork = { step = "gods", at = 1, loots = keysOf(info.TraitDictionary), needs = keysOf(g.TraitRequirements), dictionary = info.TraitDictionary,
		want = {}, req = {}, ids = {}, traits = {}, reqs = {} }
	return true
end

local STEPS = {}
function STEPS.gods(w, loot)
	if not loot then w.step, w.at = "others", 1; return end
	local data, god = G().LootData[loot], godKey(loot)
	if god and data and (data.GodLoot or loot == "HermesUpgrade" or loot == "TrialUpgrade") and not data.DebugOnly then
		godLoots[loot] = god
		for id in pairs(w.dictionary[loot]) do
			w.want[id] = true
			traitGods[id] = traitGods[id] or {}
			traitGods[id][god] = true
		end
	end
end
-- Boons given by someone met on the way (Artemis) are named after them, unless a god already has them.
function STEPS.others(w, loot)
	if not loot then w.step, w.at = "needs", 1; return end
	local who = type(loot) == "string" and loot:match("^NPC_(%u%l+)")
	if who then for id in pairs(w.dictionary[loot]) do if not traitGods[id] then traitGods[id] = { [who] = true } end end end
end
function STEPS.needs(w, id)
	if not id then w.step, w.at = "ids", 1; return end
	local want = w.want
	local r = requirement(G().TraitRequirements[id])
	if r and (want[id] or traitGods[id]) then
		w.req[id] = r
		want[id] = true
		for _, k in ipairs({ "OneOf", "TwoOf" }) do for _, x in ipairs(r[k] or {}) do want[x] = true end end
		for _, set in ipairs(r.OneFromEachSet or {}) do for _, x in ipairs(set) do want[x] = true end end
	end
end
function STEPS.ids(w)
	local traits = G().TraitData
	for id in pairs(w.want) do if traits[id] then w.ids[#w.ids + 1] = id end end
	sort(w.ids)
	w.step, w.at = "boons", 1
end
function STEPS.boons(w, id)
	if not id then w.step = "send"; return end
	local info = traitInfo(id)
	if not info then return end
	known[id] = info
	w.traits[#w.traits + 1] = quote(id) .. ":" .. encode(info)
	if w.req[id] then w.reqs[#w.reqs + 1] = quote(id) .. ":" .. encode(w.req[id]) end
end
function STEPS.send(w)
	-- The pieces are text already, so the one long line costs no more than joining them.
	seq = seq + 1
	latest.rules = '{"t":"rules","v":1,"session":"' .. session .. '","seq":' .. seq
		.. ',"traits":{' .. concat(w.traits, ",") .. '},"req":{' .. concat(w.reqs, ",") .. "}}\n"
	dirty.rules = true
	rulesReady, rulesWork = true, nil
	log("read " .. #w.traits .. " boons and " .. #w.reqs .. " requirements, " .. #latest.rules .. " bytes")
	publish("gods", { gods = godsPart() })
end
local LISTS = { gods = "loots", others = "loots", needs = "needs", boons = "ids" }
local PER_FRAME = { gods = 1, others = 4, needs = 8, boons = 6 }

local function buildRules()
	if not rulesWork then startRules(); return end
	local w = rulesWork
	local step = w.step
	for _ = 1, PER_FRAME[step] or 1 do
		local item = LISTS[step] and w[LISTS[step]][w.at]
		w.at = w.at + 1 -- before the work, so that one bad entry is skipped and not tried for ever
		STEPS[step](w, item)
		if w.step ~= step or rulesReady then return end
	end
end

-- The player can meet a god in the middle of a session, or choose another language: then every name is read again.
local function refreshGods()
	if rulesReady and language() ~= namesFor then rulesReady = false; return end
	if rulesReady then publish("gods", { gods = godsPart() }) end
end

-- ------------------------------------------------------------------ hiding what the page shows
-- The page can ask to hide the money, the boons or the health on the game's own screen, with these words and no others.
-- The game shows its display again at every step of the player, so the functions that do it get one of ours in front. That
-- happens at the first such wish, never before. The game's own state stays as it is: the parts are only drawn with opacity 0.
-- Saves hold a fixed list of names (SaveLogic.lua), so none of this can get into one.
local PARTS = L({ "money", "boons", "health" })
local SILENCE = 15 -- seconds without a word from the page, then everything is shown again
local KEEP = 1 -- seconds between looks at what the game may have drawn by another way
local wished, heardAt, hidingOff, failures = {}, 0, false, {}
local inFront = {} -- part to true once its functions have ours in front, false when this game lacks one of them

-- Asks for the time too: if this plugin should ever stop running, the game gets its display back without it.
local function hides(part) return wished[part] and now() - heardAt < SILENCE or false end

-- Counted for each function, so that one that works does not cover up for one that never does.
local function hidingWent(what, ok, err)
	if ok then failures[what] = 0; return end
	failures[what] = (failures[what] or 0) + 1
	log("hiding failed in " .. what .. ": " .. tostring(err), true)
	if failures[what] >= 3 and not hidingOff then
		hidingOff = true
		log("hiding is off until the next start", true)
		showAll()
	end
end

-- The game's boon list uses the icons of the display, so they stay while it is open.
local function boonListOpen()
	local screen = G().ActiveScreens and G().ActiveScreens.TraitTrayScreen
	return screen and not screen.Closing
end

-- Takes a part away that is being shown, with the game's own functions.
local HIDE = {
	money = function(g)
		g.HideMoneyUI()
		g.HideRerollUI()
		g.SetAlpha({ Id = g.HUDScreen.Components.ResourceBackingShadow.Id, Fraction = 0, Duration = 0 })
	end,
	-- Only the column on the left, as the game does it at the Crossroads. Keepsake, Hex and running curses are not on the page.
	boons = function(g) if not boonListOpen() then g.HideTraitUI({ KeepActiveComponents = true, FadeOutDuration = 0 }) end end,
	health = function(g) g.HideHealthUI(); g.HideManaMeter() end,
}
local SHOW = { money = { "ShowResourceUIs" }, boons = { "ShowTraitUI" }, health = { "ShowHealthUI", "ShowManaMeter" } }

local function hideNow(part)
	local g = G()
	if g.ShowingCombatUI and g.HUDScreen then hidingWent(part, pcall(HIDE[part], g)) end
end
-- While the game hides its whole display, it brings the part back itself with the next step.
local function showNow(part)
	local g = G()
	if not g.ShowingCombatUI or not g.HUDScreen then return end
	for _, name in ipairs(SHOW[part]) do
		local ok, err = pcall(g.thread, g[name])
		if not ok then log("showing again failed: " .. tostring(err), true) end
	end
end

-- These draw with the opacity they are given.
local function faint(more)
	return function(name, game)
		return function(args, ...)
			local quiet = {}
			for k, v in pairs(type(args) == "table" and args or {}) do quiet[k] = v end
			quiet.Fraction = 0
			for k, v in pairs(more or {}) do quiet[k] = v end
			-- This one can wait in the middle, so nothing stands around it.
			if name == "UpdateHealthUI" then return game(quiet, ...) end
			local ok, err = pcall(game, quiet, ...)
			hidingWent(name, ok, err)
			if not ok then return game(args, ...) end
		end
	end
end
-- These do not, so the part is taken away right after, before anything is drawn.
local function after(undo)
	return function(name, game)
		return function(...)
			game(...)
			hidingWent(name, pcall(undo, G(), ...))
		end
	end
end
-- The pulse at low health and the like are pictures of their own, laid over the bar, and do not follow its opacity.
local PULSES = { HealthBarLowPulseA = true, HealthBarLowPulseB = true, LastStandHealthBarRefillFlare = true, ManaBarLowPulseA = true }
local function withoutPulses(_, game)
	return function(args, ...)
		if type(args) == "table" and PULSES[args.Name] then return end
		return game(args, ...)
	end
end
-- The number's own pulse, at low health and with healing, lights it up whatever its opacity.
local function withoutNumberPulse(_, game)
	return function(args, ...)
		if type(args) == "table" and args.Id == G().HUDScreen.Components.HealthBack.Id then return end
		return game(args, ...)
	end
end
-- The "+5" beside the money. The game skips it in the same way while its own display is hidden.
local function noGain()
	return function() G().MapState.MoneyUI.Floating = 0 end
end
local function hideBoon(g, trait)
	if trait and trait.AnchorId and not boonListOpen() and g.GetIndex(g.HUDScreen.SlottedTraitOrder, trait.Slot) > 0 then
		g.HUDHideTrait(trait, { FadeOutDuration = 0 })
	end
end
local FRONT = {
	money = {
		ShowMoneyUI = faint(),
		ShowRerollUI = faint(),
		ShowResourceUIs = after(HIDE.money),
		MoneyGainPresentation = noGain, -- the game uses it for a loss too
	},
	boons = {
		-- With ForceShow or full opacity it is for the boon list.
		ShowTraitUI = after(function(g, args) if not args or not args.ForceShow and args.Fraction ~= 1 then HIDE.boons(g) end end),
		-- A place of its own is for the short show of a new boon, beside the number of boons.
		TraitUIAdd = after(function(g, trait, args) if not args or not args.LocationX then hideBoon(g, trait) end end),
		UpdateTraitNumber = after(function(g, trait) hideBoon(g, g.GetExistingUITrait(trait)) end),
	},
	health = {
		ShowHealthUI = faint({ IgnoreLifePips = true }),
		UpdateHealthUI = faint(), -- draws the armour again when it changes
		ShowManaMeter = faint(),
		CreateAnimation = withoutPulses,
		PulseText = withoutNumberPulse,
		-- The game too destroys the Death Defiances to hide them, and makes new ones to show them.
		RecreateLifePips = after(function(g) g.Destroy({ Ids = g.ScreenAnchors.LifePipIds }) end),
		CreateLifePip = after(function(g) g.Destroy({ Id = g.ScreenAnchors.LifePipIds[#g.ScreenAnchors.LifePipIds] }) end),
	},
}
local function goInFront(part)
	if inFront[part] ~= nil then return inFront[part] end
	local g = G()
	for name in pairs(FRONT[part]) do
		if type(g[name]) ~= "function" then
			log("cannot hide " .. part .. ": this game has no " .. name, true)
			inFront[part] = false
			return false
		end
	end
	for name, make in pairs(FRONT[part]) do
		local game = g[name]
		local ours = make(name, game)
		g[name] = function(...)
			if hides(part) then return ours(...) end
			return game(...)
		end
	end
	inFront[part] = true
	return true
end

local function wish(parts)
	for _, part in ipairs(PARTS) do
		local want = parts[part] and not hidingOff and goInFront(part) or nil
		if want ~= wished[part] then
			wished[part] = want
			log((want and "hiding " or "showing ") .. part)
			if want then hideNow(part) else showNow(part) end
		end
	end
end
function showAll()
	local ok, err = pcall(wish, {})
	if not ok then log("showing again failed: " .. tostring(err), true); wished = {} end
end

-- {"c":"hide","v":1,"id":7,"args":{"parts":["money"]}}. The whole choice every time; anything else is ignored.
local function hear(text)
	if state ~= "ok" or not text:match('^%s*{.*"c"%s*:%s*"hide"') then return end
	local list = text:match('"parts"%s*:%s*%[([^%[%]]*)%]')
	if not list then return end
	local parts = {}
	for word in list:gmatch('"([^"]*)"') do parts[word] = true end
	heardAt = now()
	wish(parts)
end

-- A number on a boon, a "+5" from just before, icons left behind by the boon list over another screen.
local function keepHidden()
	for _, part in ipairs({ "money", "boons" }) do if hides(part) then hideNow(part) end end
end

local function hiddenParts()
	local out = L()
	for _, part in ipairs(PARTS) do if hides(part) then out[#out + 1] = part end end
	return #out > 0 and out or nil
end

-- ------------------------------------------------------------------ what is happening
local function inHub() return G().CurrentHubRoom ~= nil end
local function inRun()
	local r = G().CurrentRun
	return r and r.Hero and r.CurrentRoom and not r.Hero.IsDead and not inHub() and r or nil
end

local function whole(x) return type(x) == "number" and floor(x + 0.5) or nil end
local function count(t) if type(t) ~= "table" then return nil end local n = 0; for _ in pairs(t) do n = n + 1 end; return n end

local function readContext()
	local g = G()
	local where = inHub() and "house" or inRun() and "run" or "menu"
	local screen = g.ActiveScreenOrder and g.ActiveScreenOrder[#g.ActiveScreenOrder]
	publish("context", { where = where, screen = type(screen) == "string" and screen or nil, hidden = hiddenParts() })
end

-- The word the game shows for a rarity. Everything in it has one inside, but gifts of the characters met on the way are shown
-- with a blank instead (Echo's are all "Epic"), and an Infusion with its own word.
local function shownRarity(t, rarity)
	local own = t and t.CustomRarityName
	if type(own) == "string" then
		if not own:match("%S") then return nil end
		if own == "Boon_Infusion" then return "Infusion" end
	end
	return type(rarity) == "string" and rarity or nil
end

local function held(t)
	local id = t.Name
	-- In its list the game gives a hammer or a keepsake a level, not a rarity.
	local ranked = t.IsHammerTrait or t.CustomRarityLevels
	local h = { id = id, rarity = not ranked and shownRarity(t, t.Rarity) or nil, slot = type(t.Slot) == "string" and t.Slot or nil }
	if (t.StackNum or 1) > 1 then h.level = t.StackNum end
	if not known[id] then
		h.name = name(t.CustomTitle or id)
		h.icon = type(t.Icon) == "string" and t.Icon or nil
	end
	return h
end

local ELIGIBLE_AGAIN = 5 -- seconds: some answers depend on more than the boons held
local eligibleFor, eligible, eligibleAt = nil, nil, 0
local sawRun = false
local function readEligible(run, signature)
	local room, t = run.CurrentRoom, now()
	signature = signature .. "|" .. tostring(room.Name) .. "|" .. tostring(room.ChosenRewardType)
	if eligibleFor == signature and t - eligibleAt < ELIGIBLE_AGAIN then return eligible end
	local g = G()
	-- In a Trial of the Gods the game offers no Duo at all. That ends with the room, so it says nothing about the build.
	local trial = room.ChosenRewardType == "Devotion"
	local out
	for id, info in pairs(known) do
		if (info.kind == "duo" or info.kind == "legendary") and g.TraitRequirements[id] then
			local ok, met = pcall(g.HasTraitRequirements, id)
			if ok and met then
				local ok2, yes = pcall(g.IsTraitEligible, g.TraitData[id])
				if trial and not yes and not (run.BannedTraits and run.BannedTraits[id]) then ok2 = false end
				if ok2 then out = out or {}; out[id] = yes and true or false end
			end
		end
	end
	eligibleFor, eligible, eligibleAt = signature, out, t
	return out
end

-- The gods that count towards the run's limit, the way the game's GetInteractedGodsThisRun does it: a god stays met when the
-- boon is gone, and some trials start with one. Hermes, Chaos and Selene are added; they never use up a place.
local ALSO_MET = { HermesUpgrade = true, TrialUpgrade = true, SpellDrop = true }
local function godsMet(run)
	local data, gods = G().LootData or {}, L()
	for loot in pairs(run.LootTypeHistory or {}) do
		local god = (ALSO_MET[loot] or data[loot] and data[loot].GodLoot) and godKey(loot)
		if god then gods[#gods + 1] = god end
	end
	sort(gods)
	return gods
end

local function hexCharge(run, spell)
	local g = G()
	if not spell then return nil end
	local weapon = type(spell.PreEquipWeapons) == "table" and spell.PreEquipWeapons[1]
	if not weapon then return nil end
	local data = g.GetWeaponData(run.Hero, weapon)
	local cost = data and g.GetManaSpendCost(data)
	if not cost or cost <= 0 then return nil end
	return math.max(0, math.min(1, (run.SpellCharge or 0) / cost))
end

-- The boss at the end of each region (room set). Only one the player has stood before is named, so nobody is given away.
local BOSSES = { F = "Hecate", G = "Scylla", H = "InfestedCerberus", I = "Chronos", N = "Polyphemus", O = "Eris", P = "Prometheus", Q = "TyphonHead" }
-- Once the fight is won there is no next one in this region.
local function nextBoss(biome, room)
	local where, fight = tostring(room.Name), type(room.Encounter) == "table" and room.Encounter or {}
	if where:match("_PostBoss") or where:match("_Boss%d") and (fight.Completed or fight.BossKillPresentation) then return nil end
	local entered = G().GameState and G().GameState.RoomsEntered
	if not entered or not BOSSES[biome] then return nil end
	return (entered[biome .. "_Boss01"] or entered[biome .. "_Boss02"]) and BOSSES[biome] or nil
end

-- The Vow of Rivals makes the boss of this region a harder one, with other health and marks. The game's own rule.
local function harderBoss()
	local ok, hard = pcall(G().IsBossDifficultyShrineUpgradeActive)
	return ok and hard and true or nil
end

-- A boon of Dionysus hides the player's health: the game then draws a full bar and no number.
local function healthIsSecret()
	local ok, secret = pcall(G().IsHealthHidden)
	return ok and secret and true or nil
end

local function readRun()
	local g, run = G(), inRun()
	if not run then publish("run", { active = false }); return end
	local hero, room = run.Hero, run.CurrentRoom
	local traits, seen, sig = L(), {}, {}
	local spell, aspect, keepsake
	for _, t in ipairs(hero.Traits or {}) do
		local id = t.Name
		if id and not seen[id] then
			if t.Slot == "Spell" then spell = t elseif t.Slot == "Aspect" then aspect = t elseif t.Slot == "Keepsake" then keepsake = t end
			if t.Slot ~= "Aspect" and not t.Hidden and (known[id] or t.Slot or t.IsHammerTrait) then
				seen[id] = true
				traits[#traits + 1] = held(t)
				sig[#sig + 1] = id
			end
		end
	end
	local weapon
	for _, w in ipairs(g.WeaponSets and g.WeaponSets.HeroPrimaryWeapons or {}) do
		if hero.Weapons and hero.Weapons[w] then weapon = w; break end
	end
	local pins = L()
	for _, p in ipairs(g.GameState and g.GameState.StoreItemPins or {}) do if p.StoreName == "TraitData" then pins[#pins + 1] = p.Name end end
	local biome = type(room.RoomSetName) == "string" and room.RoomSetName or nil
	if biome and biome:match("^%u_") then biome = biome:sub(1, 1) end
	local secret = healthIsSecret()
	local boss = biome and nextBoss(biome, room) or nil
	local lives, hex = count(hero.LastStands), hexCharge(run, spell)
	if not sawRun then
		sawRun = true
		log("first run data: " .. tostring(room.Name) .. ", " .. #traits .. " boons and items")
	end
	publish("run", {
		active = true,
		hp = not secret and whole(hero.Health) or nil, maxHp = not secret and whole(hero.MaxHealth) or nil, hpHidden = secret,
		armor = (hero.HealthBuffer or 0) > 0 and whole(hero.HealthBuffer) or nil,
		mana = whole(hero.Mana), maxMana = whole(hero.MaxMana),
		hex = hex and floor(hex * 50 + 0.5) / 50 or nil,
		lives = lives, maxLives = whole(hero.MaxLastStands),
		gold = whole(g.GameState and g.GameState.Resources and g.GameState.Resources.Money),
		biome = biome, biomeName = biome and name("Biome" .. biome) or nil,
		nextBoss = boss, nextBossHarder = boss and harderBoss(),
		depth = whole(run.RunDepthCache), room = room.Name,
		weapon = weapon, weaponName = name(weapon),
		aspect = aspect and aspect.Name or nil, aspectName = aspect and name(aspect.Name) or nil,
		keepsake = keepsake and keepsake.Name or nil,
		traits = traits, gods = godsMet(run), maxGods = whole(run.MaxGodsPerRun), pins = pins,
		eligible = rulesReady and readEligible(run, concat(sig, ",") .. (run.IsDreamRun and "d" or "")) or nil,
		rerolls = whole(run.NumRerolls),
	})
end

-- Only what the game draws on the door: see CreateDoorRewardPreview in the game's RewardPresentation.lua.
local function reward(kind, loot, room)
	local g = G()
	if kind == "Boon" and loot then return { reward = kind, god = godKey(loot), name = name(loot) } end
	if kind == "HermesUpgrade" or kind == "TrialUpgrade" or kind == "SpellDrop" then return { reward = kind, god = godKey(kind), name = name(kind) } end
	if kind == "Devotion" and room.Encounter and room.Encounter.LootAName then
		local e = room.Encounter
		return { reward = kind, god = godKey(e.LootAName), name = name(e.LootAName) },
			e.LootBName and { reward = "Boon", god = godKey(e.LootBName), name = name(e.LootBName) } or nil
	end
	-- Resources only have a text without the "Drop" of what lies on the floor.
	return { reward = kind, name = name(kind) or type(kind) == "string" and (name((kind:gsub("Drop$", ""))) or name((kind:gsub("BigDrop$", "")))) or nil }
end

local function readExit(id, door, hideAll)
	local g, room = G(), door.Room
	local exit = { id = id }
	local where = type(room.Name) == "string" and room.Name or ""
	if where:match("_MiniBoss") then exit.kind = "miniboss" elseif where:match("_Boss%d") then exit.kind = "boss" end
	local kind, override = room.ChosenRewardType, room.RewardPreviewOverride
	local arrow = door.DefaultRewardPreviewOverride -- drawn on ways out that lead on, instead of a reward
	local here = g.RoomData and g.RoomData[g.CurrentRun.CurrentRoom.Name]
	-- The curse that hides rewards leaves what the game draws instead of one.
	local covered = hideAll and not override and not room.NextRoomSet and not (arrow and here and here.UseDefaultRewardPreview)
	-- In Ephyra the way back and the side rooms are plain doors: no preview, but no question mark either.
	local way = (where == "N_Hub" or door.ReturnToPreviousRoomName == "N_Hub") and "city" or door.ReturnToPreviousRoom and "back" or where:match("^N_Sub") and "side" or nil
	if where:match("^Chaos_") then
		-- The gate shows no reward, but it looks like no other and always leads to Chaos.
		exit.kind, exit.reward, exit.name = "chaos", "TrialUpgrade", name("TrialUpgrade")
		exit.god = godMet("TrialUpgrade") and godKey("TrialUpgrade") or nil
	elseif way == "city" or way == "back" then
		exit.kind = way
	elseif way and (door.HideRewardPreview or room.HideRewardPreview) then
		exit.kind = way
	elseif door.HideRewardPreview or room.HideRewardPreview or covered then
		exit.hidden, exit.kind = true, nil
	elseif arrow and (here and here.UseDefaultRewardPreview or kind == nil and not override and not room.NextRoomSet and not room.CageRewards) then
		exit.kind = exit.kind or "exit"
	elseif override == "ShopPreview" then
		exit.kind = "shop"
	elseif override and tostring(override):match("^ClockworkCountdown%d$") then
		exit.reward = override -- Tartarus: how many such doors are left before the boss
	elseif override == "HadesLockIcon" then
		exit.kind, exit.name = "exit", name("Biome" .. tostring(room.RoomSetName))
	elseif override or room.NextRoomSet then
		exit.name = type(room.NextRoomSet) == "table" and type(room.NextRoomSet[1]) == "string" and name("Biome" .. room.NextRoomSet[1]) or nil
		if not exit.kind and (not override or tostring(override):match("^Exit")) then exit.kind = "exit" end
	elseif type(room.CageRewards) == "table" and #room.CageRewards > 0 then
		local also = L()
		for i, c in ipairs(room.CageRewards) do
			local r = reward(c.RewardType, c.ForceLootName, room)
			if i == 1 then for k, v in pairs(r) do exit[k] = v end else also[#also + 1] = r end
		end
		if #also > 0 then exit.also = also end
	elseif kind == nil or kind == "Story" then
		exit.kind = exit.kind or "story"
	elseif kind == "Shop" then
		exit.reward, exit.kind = "Shop", "shop"
	else
		local a, b = reward(kind, room.ForceLootName, room)
		for k, v in pairs(a) do exit[k] = v end
		if b then exit.also = L({ b }) end
	end
	return exit
end

local STEP = 100 -- the game's units; about the width of a person
local function readDoors()
	local g, run = G(), inRun()
	local exits = L()
	if run and run.CurrentRoom.ExitsUnlocked and g.MapState then
		local list = {}
		local hideAll = g.HasHeroTraitValue and g.HasHeroTraitValue("HiddenRoomReward")
		for id, door in pairs(g.MapState.OfferedExitDoors or {}) do
			if door.Room and (not door.SkipUnlock or door.RewardPreviewIconIds) then -- a door locked by a fight shows its reward only later
				local ok, at = pcall(g.GetLocation, { Id = door.ObjectId or id })
				local x, y = ok and type(at) == "table" and whole(at.X) or nil, ok and type(at) == "table" and whole(at.Y) or nil
				list[#list + 1] = { id = tonumber(id) or 0, x = x or 0, at = x and y and { x = x, y = y } or nil, door = door }
			end
		end
		sort(list, function(a, b) if a.x ~= b.x then return a.x < b.x end return a.id < b.id end)
		for _, e in ipairs(list) do
			local exit = readExit(e.id, e.door, hideAll)
			if e.at then exit.x, exit.y = e.at.x, e.at.y end
			exits[#exits + 1] = exit
		end
	end
	-- With many doors the page draws a map. In whole steps, so that a small move is not a new message.
	local me
	if #exits > 4 then
		local ok, at = pcall(g.GetLocation, { Id = run.Hero.ObjectId })
		local function step(v) return floor(v / STEP + 0.5) * STEP end
		if ok and type(at) == "table" and type(at.X) == "number" and type(at.Y) == "number" then me = { x = step(at.X), y = step(at.Y) } end
	end
	publish("doors", { exits = exits, me = me })
end

-- What a curse does, in our own few words after the game's; the numbers are the ones on the button.
local function each(move, key, what)
	return function(d) return d[key] and "Each " .. move .. " costs " .. whole(d[key]) .. " " .. what end
end
local CURSES = {
	ChaosNoMoneyCurse = function() return "No gold" end,
	ChaosHealthCurse = function(d) return d.TooltipHealthCurse and whole(math.abs(d.TooltipHealthCurse)) .. " less max health" end,
	ChaosHiddenRoomRewardCurse = function() return "Doors hide their rewards" end,
	ChaosDamageCurse = function(d) return d.TooltipDamageCurse and "You take " .. whole(d.TooltipDamageCurse) .. "% more damage" end,
	ChaosPrimaryAttackCurse = each("Attack", "TooltipDamage", "health"),
	ChaosSecondaryAttackCurse = each("Special", "TooltipDamage", "health"),
	ChaosCastCurse = each("Cast", "TooltipDamage", "health"),
	ChaosExAttackCurse = each("Omega move", "TooltipDamage", "health"),
	ChaosDashCurse = each("Dash", "TooltipDrain", "magick"),
	ChaosManaFocusCurse = function() return "Magick refills only between rooms" end,
	ChaosDeathWeaponCurse = function() return "Slain foes throw a bomb" end,
	ChaosSpeedCurse = function(d) return d.TooltipSpeedPenalty and "You move " .. whole(math.abs(d.TooltipSpeedPenalty)) .. "% slower" end,
	ChaosStunCurse = function(d) return d.Duration and string.format("Each hit stuns you for %.1f s", d.Duration) end,
	ChaosMetaUpgradeCurse = function() return "Your Arcana Cards do nothing" end,
	-- These say themselves how long they last.
	ChaosCommonCurse = function(_, n) return n and "Your next " .. n .. " god boons are Common", true end,
	ChaosRestrictBoonCurse = function(_, n) return n and "One choice fewer in your next " .. n .. " god boons", true end,
	ChaosTimeCurse = function(d, n)
		return n and d.Duration and d.Damage and "Clear " .. n .. " encounters in " .. whole(d.Duration) .. " s or take " .. whole(d.Damage) .. " damage", true
	end,
}
-- `data` is what the game put behind the button: for Chaos the curse, with its numbers rolled.
local function curseText(id, data)
	if not CURSES[id] or type(data) ~= "table" or data.Name ~= id then return nil end
	local n = type(data.RemainingUses) == "number" and whole(data.RemainingUses) or nil
	local effect, complete = CURSES[id](type(data.ExtractData) == "table" and data.ExtractData or {}, n)
	if not effect or complete or not n then return effect or nil end
	return effect .. " for " .. n .. (data.UsesAsRooms and " room" or " encounter") .. (n == 1 and "" or "s")
end

-- What the blessing gives once the curse has passed, in the same way.
local function gives(key, before, after)
	return function(d) return d[key] and before .. whole(math.abs(d[key])) .. after end
end
local BLESSINGS = {
	ChaosWeaponBlessing = gives("TooltipDamageBonus", "+", "% Attack damage"),
	ChaosSpecialBlessing = gives("TooltipDamageBonus", "+", "% Special damage"),
	ChaosCastBlessing = gives("TooltipDamageBonus", "+", "% Cast damage"),
	ChaosOmegaDamageBlessing = gives("TooltipDamageBonus", "+", "% Omega damage per Aether"),
	ChaosHealthBlessing = gives("TooltipHealth", "+", " max health"),
	ChaosManaBlessing = gives("TooltipMana", "+", " max magick"),
	ChaosManaOverTimeBlessing = gives("TooltipManaRecovery", "+", " magick a second"),
	ChaosManaCostBlessing = gives("ManaCost", "-", "% magick cost"),
	ChaosExSpeedBlessing = gives("TooltipWeaponSpeed", "Omega moves ", "% faster"),
	ChaosSpeedBlessing = gives("TooltipSpeedBonus", "Move and sprint ", "% faster"),
	ChaosRarityBlessing = gives("TooltipBonusChance", "+", "% chance of Rare or better"),
	ChaosMoneyBlessing = gives("TooltipMoneyRewardIncrease", "+", "% gold"),
	ChaosElementalBlessing = gives("ElementCount", "+", " of every element"),
	ChaosDoorHealBlessing = gives("TooltipHeal", "+", " health at each exit"),
	ChaosHarvestBlessing = gives("TooltipBonus", "+", "% chance of double from tools"),
	ChaosLastStandBlessing = function() return "+1 Death Defiance" end,
}
-- The game keeps the blessing, with its own numbers, inside the curse that turns into it.
local function blessingText(id, data)
	local after = type(data) == "table" and type(data.OnExpire) == "table" and data.OnExpire.TraitData
	if not BLESSINGS[id] or type(after) ~= "table" or after.Name ~= id then return nil end
	return BLESSINGS[id](type(after.ExtractData) == "table" and after.ExtractData or {}) or nil
end

-- Rerolls left, when this offer can be rerolled: the rule for the button in the game's UpgradeChoiceLogic.lua.
local function rerolls(source)
	local g, run = G(), G().CurrentRun
	if not g.HeroHasTrait or not g.HeroHasTrait("PanelRerollMetaUpgrade") or source.BlockReroll then return nil end
	local cost = (g.RerollCosts or {})[source.Name == "WeaponUpgrade" and "Hammer" or "Boon"] or -1
	if cost <= 0 then return nil end
	cost = cost + ((run.CurrentRoom.SpentRerolls or {})[source.ObjectId] or 0)
	return (run.NumRerolls or 0) >= cost and whole(run.NumRerolls) or nil
end

-- What the card on the screen says. The option itself can be one step higher: with Rarify at hand the game raises it there as soon as the
-- card is highlighted, only to see whether it could, and leaves it so.
local function rarityOf(option, button)
	local card = button and button.Data
	if type(card) == "table" and card.Name == option.ItemName and type(card.Rarity) == "string" then return card.Rarity end
	return option.Rarity
end

local KINDS = { WeaponUpgrade = "hammer", StackUpgrade = "pom", TrialUpgrade = "chaos" }
local function readOffer()
	local g = G()
	local screen = g.ScreenAnchors and g.ScreenAnchors.ChoiceScreen
	local source = screen and screen.Source
	if not inRun() or not source or screen.Closing or not g.ActiveScreens or g.ActiveScreens[screen.Name] ~= screen then
		publish("offer", { open = false })
		return
	end
	local options = source.UpgradeOptions
	-- The game sorts the options and then draws them one by one: wait until all are there.
	if not options or not screen.UpgradeButtons or #screen.UpgradeButtons < #options then return end
	local out = L()
	for i, o in ipairs(options) do
		local t = g.TraitData[o.ItemName]
		local row = {
			id = o.ItemName, name = name(t and t.CustomTitle or o.ItemName), rarity = shownRarity(t, rarityOf(o, screen.UpgradeButtons[i])),
			slot = t and type(t.Slot) == "string" and t.Slot or nil, icon = t and type(t.Icon) == "string" and t.Icon or nil,
			replaces = o.TraitToReplace, blocked = o.Blocked and true or nil,
		}
		if source.StackOnly and t then
			local have = g.GetHeroTrait and g.GetHeroTrait(o.ItemName)
			row.oldLevel = have and (have.StackNum or 1) or nil
			row.level = row.oldLevel and row.oldLevel + (source.StackNum or 1) or nil
		end
		if o.Type == "TransformingTrait" and o.SecondaryItemName then
			local curse = o.SecondaryItemName
			row.curse, row.curseName = curse, name(curse)
			local data = screen.UpgradeButtons[i] and screen.UpgradeButtons[i].Data
			local ok, text = pcall(curseText, curse, data)
			row.curseText = ok and text or nil
			ok, text = pcall(blessingText, o.ItemName, data)
			row.blessingText = ok and text or nil
			-- The game draws the curse's picture and has a name for every pair.
			local drawn = g.TraitData[curse] and g.TraitData[curse].Icon
			row.icon = type(drawn) == "string" and drawn or row.icon
			row.name = name("ChaosCombo_" .. curse .. "_" .. o.ItemName) or row.name
		end
		out[#out + 1] = row
	end
	local kind = source.StackOnly and "pom" or KINDS[source.Name] or (source.GodLoot or source.Name == "HermesUpgrade") and "boon" or "other"
	publish("offer", { open = true, source = source.Name, kind = kind, god = godKey(source.Name), name = name(source.Name), options = out, rerolls = rerolls(source) })
end

-- Health marks of the part of the fight the boss is in. A stage with NewMaxHealth starts a new full bar.
local function marksOf(e)
	local g = G()
	local hard = harderBoss()
	local parts, part, active = { L() }, 1, 1
	for i, s in ipairs(e.AIStages or {}) do
		if s.NewMaxHealth and i > 1 then part = part + 1; parts[part] = L() end
		if i == e.AIStageActive then active = part end
		local data = s.AIData or {}
		local x = data.AIEndHealthThreshold
		local over = hard and s.EMStageDataOverrides and s.EMStageDataOverrides.AIData
		if over and over.AIEndHealthThreshold then x = over.AIEndHealthThreshold end
		if type(data.ThresholdOverrideIfInRoom) == "table" and g.CurrentRun.CurrentRoom.Name == data.ThresholdOverrideIfInRoom.Room then x = data.ThresholdOverrideIfInRoom.Value end
		local list = parts[part]
		if type(x) == "number" and x > 0.02 and x < 1 and x ~= list[#list] then list[#list + 1] = x end
	end
	-- Not every fight gets to its last bar. The game ends it after `Phases` of them, or after one: Chronos has a third only when harder.
	local count = tonumber(e.Phases) or 1
	return parts[active], active, math.max(active, math.min(count, #parts))
end

-- The name the game draws over a health bar. Some bosses have others for later meetings or harder versions. The game picks among those
-- that apply when it makes the bar, so this looks once per fight. It picks by chance: with more than one, the plain name is used.
local barNames = setmetatable({}, { __mode = "k" })
local function barName(owner, data)
	if barNames[owner] == nil then
		local fits = {}
		for _, alt in pairs(type(data.AltHealthBarTextIds) == "table" and data.AltHealthBarTextIds or {}) do
			local ok, yes = true, true
			if alt.GameStateRequirements ~= nil then ok, yes = pcall(G().IsGameStateEligible, alt, alt.GameStateRequirements) end
			if ok and yes then fits[#fits + 1] = alt.TextId end
		end
		barNames[owner] = #fits == 1 and fits[1] or data.HealthBarTextId or ""
	end
	return name(barNames[owner]) or name(data.HealthBarTextId or "")
end

-- The same without the title, for a big heading: Chronos, not Chronos, Titan of Time. Another name altogether stays whole: Infernal
-- Cerberus is not the Infernal Beast any more.
local function shortName(e, full)
	local short = name(e.Name)
	if short and full and barNames[e] ~= e.HealthBarTextId and not full:find(short, 1, true) then return full end
	return short
end

-- Some fights have one health bar for everybody in them: Scylla and her band, Charybdis and its arms. The page shows that
-- same bar, not the health of each. Returns nil in every other fight.
local function groupBoss(run)
	local g, encounter = G(), run.CurrentRoom.Encounter
	if type(encounter) ~= "table" or not encounter.UseGroupHealthBar or type(encounter.GroupHealthBarTypes) ~= "table" then return nil end
	local out = L()
	local max, health, immune = encounter.GroupMaxHealth or 0, 0, true
	for _, id in pairs(encounter.HealthBarUnitIds or {}) do
		local e = (g.ActiveEnemies or {})[id]
		if e then
			health = health + math.max(0, e.Health or 0)
			if not e.IsDead and (type(e.InvulnerableFlags) ~= "table" or next(e.InvulnerableFlags) == nil) then immune = false end
		end
	end
	if max <= 0 or health <= 0 then return out end
	-- The fight changes at shares of the whole bar. Each kind of enemy has its own list of them.
	local marks, seen = L(), {}
	for _, kind in ipairs(encounter.GroupHealthBarTypes) do
		local stages = ((g.EnemyData or {})[kind] or {}).AIStages
		for _, s in ipairs(type(stages) == "table" and stages or {}) do
			local x = (s.AIData or {}).AIEndGroupHealthThreshold
			if type(x) == "number" and x > 0.02 and x < 1 and not seen[x] then seen[x] = true; marks[#marks + 1] = x end
		end
	end
	sort(marks, function(a, b) return a > b end)
	local first = encounter.GroupHealthBarTypes[1]
	local title = barName(encounter, (g.EncounterData or {})[encounter.Name] or encounter)
	out[1] = {
		id = first, name = title or name(first), short = name(first), hp = whole(health), maxHp = whole(max),
		frac = floor(math.min(1, health / max) * 1000 + 0.5) / 1000, marks = marks, immune = immune or nil,
	}
	return out
end

local function readBoss()
	local g, list = G(), {}
	local group = inRun() and groupBoss(inRun())
	if group then publish("boss", { list = group }); return end
	if inRun() then
		for _, e in pairs(g.ActiveEnemies or {}) do
			if type(e) == "table" and e.UseBossHealthBar and not e.HideHealthBar and not e.IsDead and (e.Health or 0) > 0 and (e.MaxHealth or 0) > 0 then list[#list + 1] = e end
		end
	end
	sort(list, function(a, b)
		if (a.GroupHealthBarOwner and 1 or 0) ~= (b.GroupHealthBarOwner and 1 or 0) then return a.GroupHealthBarOwner and true or false end
		if a.MaxHealth ~= b.MaxHealth then return a.MaxHealth > b.MaxHealth end
		return (a.ObjectId or 0) < (b.ObjectId or 0)
	end)
	local out = L()
	for i = 1, math.min(#list, 4) do
		local e = list[i]
		local marks, phase, phases = marksOf(e)
		local title = barName(e, e)
		out[i] = {
			id = e.Name, name = title or name(e.Name), short = shortName(e, title),
			hp = whole(e.Health), maxHp = whole(e.MaxHealth), frac = floor(math.max(0, math.min(1, e.Health / e.MaxHealth)) * 1000 + 0.5) / 1000,
			phase = phase, phases = phases, marks = marks,
			immune = type(e.InvulnerableFlags) == "table" and next(e.InvulnerableFlags) ~= nil or nil,
		}
	end
	publish("boss", { list = out })
end

-- ------------------------------------------------------------------ one small job per frame
local JOBS = {
	{ name = "rules", every = 0, run = buildRules, when = function() return not rulesReady end },
	{ name = "offer", every = 0.1, run = readOffer },
	{ name = "boss", every = 0.5, run = readBoss },
	{ name = "doors", every = 0.5, run = readDoors },
	{ name = "context", every = 0.5, run = readContext },
	{ name = "run", every = 0.5, run = readRun },
	{ name = "gods", every = 5, run = refreshGods },
	{ name = "hiding", every = KEEP, run = keepHidden, when = function() return next(wished) ~= nil end },
}
local turn, lastBeat = 0, 0

local function stop(reason)
	state, stateReason = "stopped", tostring(reason):sub(1, 200)
	log("stopped: " .. stateReason, true)
	showAll()
	if conn then push(hello()) end
end

-- What the plugin costs. The slowest part of the slowest frame is named, so that one line in the log says where to look.
local SLOW = 0.002
local cost, part, partTime, startUp = nil, nil, 0, true
local function newCost(t) cost = { since = t, frames = 0, total = 0, worst = 0, slow = 0 } end
local function timed(what, from)
	local t = now()
	if t - from > partTime then part, partTime = what, t - from end
	return t
end
local function reportCost(t)
	if startUp and not rulesReady or not startUp and t - cost.since < 300 then return end
	log(string.format("cost per frame %s: %.3f ms on average, %.2f ms at most (%s %.2f ms, %d s after the start, Lua memory %+d KB), %d of %d frames over %d ms",
		startUp and "during start-up" or "over 5 minutes", cost.total / cost.frames * 1000, cost.worst * 1000, cost.part or "nothing",
		(cost.partTime or 0) * 1000, cost.at or 0, cost.memory or 0, cost.slow, cost.frames, SLOW * 1000))
	startUp = false
	newCost(t)
end

local steppedAt = 0
local function step(t)
	if not conn then connect(t); timed("connecting", t); return end
	local pause = t - steppedAt
	steppedAt = t
	if t >= listenAt then
		listenAt = t + 0.25
		if not listen(hear) then drop(1); timed("listening", t); return end
		if next(wished) then
			if t - heardAt >= SILENCE then log("nothing from the page for a while"); showAll()
			-- After a pause of the game its display may have come back before the page was heard again.
			elseif pause > SILENCE / 2 then for part in pairs(wished) do hideNow(part) end end
		end
		t = timed("listening", t)
	end
	if t - lastBeat >= 2 then
		lastBeat = t
		if queueEnd - queueAt < 40 then push(line("beat", {})) end
	end
	if state == "ok" and G().TraitData then
		for _ = 1, #JOBS do
			turn = turn % #JOBS + 1
			local job = JOBS[turn]
			if t >= (job.at or 0) and (not job.when or job.when()) then
				job.at = t + job.every
				local what = rulesWork and job.name == "rules" and "rules, " .. rulesWork.step or job.name
				local ok, err = pcall(job.run)
				if ok then job.failed = 0 else
					job.failed = (job.failed or 0) + 1
					log(job.name .. " failed: " .. tostring(err), true)
					if job.failed >= 3 then stop(job.name .. ": " .. tostring(err)) end
				end
				t = timed(what, t)
				break
			end
		end
	end
	if conn then pump(); timed("sending", t) end
end

-- Lines wait for a moment when a short stall does no harm: outside a run, or in a room that is cleared.
local function quiet()
	local run = inRun()
	return not run or run.CurrentRoom.ExitsUnlocked
end

local broken = 0
local memory = collectgarbage and function() return collectgarbage("count") end or function() return 0 end
rom.gui.add_always_draw_imgui(function()
	if broken >= 3 then return end
	local t = now()
	if not cost then newCost(t) end
	local before = memory()
	part, partTime = nil, 0
	local ok, err = pcall(step, t)
	if ok then broken = 0 else
		broken = broken + 1
		log("failed: " .. tostring(err), true)
		pcall(drop, 5)
	end
	if #waiting > 0 then
		local calm, yes = pcall(quiet)
		if urgent or calm and yes then
			local from = now()
			pcall(flushLog)
			timed("writing the log", from)
		end
	end
	local spent = now() - t
	cost.frames, cost.total = cost.frames + 1, cost.total + spent
	if spent > SLOW then cost.slow = cost.slow + 1 end
	if spent > cost.worst then
		cost.worst, cost.part, cost.partTime, cost.at, cost.memory = spent, part, partTime, os.time() - started, floor(memory() - before)
	end
	reportCost(t)
end)
