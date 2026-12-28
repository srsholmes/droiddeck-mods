-- A pretend Don't Starve, written by us, to run the real mod on a computer without the game.
-- It has just the functions the mod calls, with the game's own names. No game code is in here.
--   luajit game-src/pretend-game.lua fixture <name>   prints what the page would receive
--   luajit game-src/pretend-game.lua selftest         checks the awkward cases

local HERE = arg[0]:match("^(.*)/[^/]+$") or "."
local MOD = HERE .. "/../game/mods/droiddeck-companion/"
local DAY = 480

-- name, food: hunger, health, sanity, days it keeps, cook tags
local ITEMS = {
	berries = { "Berries", 9.4, 0, 0, 6, { fruit = 0.5 } },
	berries_cooked = { "Roasted Berries", 12.5, 1, 0, 3, { fruit = 0.5, precook = 1 } },
	carrot = { "Carrot", 12.5, 1, 0, 10, { veggie = 1 } },
	cookedmeat = { "Cooked Meat", 25, 3, 0, 10, { meat = 1, precook = 1 }, "meat_cooked" },
	meat = { "Meat", 25, 1, -10, 6, { meat = 1 } },
	smallmeat = { "Morsel", 12.5, 0, -10, 6, { meat = 0.5 } },
	froglegs = { "Frog Legs", 12.5, 0, -10, 6, { meat = 0.5 } },
	fish = { "Fish", 12.5, 1, 0, 3, { meat = 0.5, fish = 1 } },
	honey = { "Honey", 9.4, 3, 0, 40, { sweetener = 1 } },
	bird_egg = { "Egg", 9.4, 0, 0, 10, { egg = 1 } },
	green_cap_cooked = { "Cooked Green Cap", 0, -1, 15, 10, { veggie = 0.5, precook = 1 } },
	twigs = { "Twigs", cook = { inedible = 1 } }, log = { "Log" }, cutgrass = { "Cut Grass" }, flint = { "Flint" },
	rocks = { "Rocks" }, goldnugget = { "Gold Nugget" }, silk = { "Silk" }, pigskin = { "Pig Skin" }, rope = { "Rope" },
	boards = { "Boards" }, cutstone = { "Cut Stone" }, charcoal = { "Charcoal" }, beefalowool = { "Beefalo Wool" },
	horn = { "Beefalo Horn" }, cutreeds = { "Cut Reeds" }, papyrus = { "Papyrus" }, houndstooth = { "Hound's Tooth" },
	torch = { "Torch" }, axe = { "Axe" }, pickaxe = { "Pickaxe" }, spear = { "Spear" }, heatrock = { "Thermal Stone" },
	backpack = { "Backpack" }, beefalohat = { "Beefalo Hat" }, armorgrass = { "Grass Suit" }, strawhat = { "Straw Hat" },
	campfire = { "Campfire" }, firepit = { "Fire Pit" }, trap = { "Trap" }, shovel = { "Shovel" }, hammer = { "Hammer" },
	razor = { "Razor" }, researchlab = { "Science Machine" }, cookpot = { "Crock Pot" }, icebox = { "Ice Box" },
	flowerhat = { "Garland" }, petals = { "Petals" }, footballhat = { "Football Helmet" }, armorwood = { "Log Suit" },
	winterhat = { "Winter Hat" }, earmuffshat = { "Rabbit Earmuffs" }, rabbit = { "Rabbit" }, treasurechest = { "Chest" },
}
-- tab, level (0 bare hands, 1 science machine, 2 alchemy engine), ingredients
local RECIPES = {
	{ "campfire", "Light", 0, { cutgrass = 3, log = 2 } }, { "firepit", "Light", 0, { log = 2, rocks = 12 } },
	{ "torch", "Light", 0, { cutgrass = 2, twigs = 2 } }, { "cookpot", "Food", 1, { cutstone = 3, charcoal = 6, twigs = 6 } },
	{ "icebox", "Food", 2, { goldnugget = 2, boards = 1 } }, { "trap", "Survival", 0, { twigs = 2, cutgrass = 6 } },
	{ "backpack", "Survival", 1, { cutgrass = 4, twigs = 4 } }, { "heatrock", "Survival", 2, { rocks = 10, pickaxe = 1, flint = 3 } },
	{ "axe", "Tools", 0, { twigs = 1, flint = 1 } }, { "pickaxe", "Tools", 0, { twigs = 2, flint = 2 } },
	{ "shovel", "Tools", 1, { twigs = 2, flint = 2 } }, { "hammer", "Tools", 1, { twigs = 3, rocks = 3, rope = 2 } },
	{ "razor", "Tools", 1, { twigs = 2, flint = 2 } }, { "researchlab", "Science", 0, { goldnugget = 1, log = 4, rocks = 4 } },
	{ "rope", "Refine", 1, { cutgrass = 3 } }, { "boards", "Refine", 1, { log = 4 } }, { "cutstone", "Refine", 1, { rocks = 3 } },
	{ "treasurechest", "Structures", 1, { boards = 3 } }, { "spear", "Fight", 1, { twigs = 2, rope = 1, flint = 1 } },
	{ "armorgrass", "Fight", 0, { cutgrass = 10, twigs = 2 } }, { "armorwood", "Fight", 1, { log = 8, rope = 2 } },
	{ "footballhat", "Fight", 2, { pigskin = 1, rope = 1 } }, { "earmuffshat", "Dress", 0, { rabbit = 2, twigs = 1 } },
	{ "strawhat", "Dress", 0, { cutgrass = 12 } }, { "beefalohat", "Dress", 1, { beefalowool = 8, horn = 1 } },
	{ "winterhat", "Dress", 2, { beefalowool = 4, silk = 4 } }, { "flowerhat", "Dress", 0, { petals = 12 } },
}
-- hunger, health, sanity, days, cook time factor. The numbers of game build 12527201.
local DISHES = {
	butterflymuffin = { "Butter Muffin", 37.5, 20, 5, 15, 2 }, frogglebunwich = { "Froggle Bunwich", 37.5, 20, 5, 15, 2 },
	taffy = { "Taffy", 25, -3, 15, 15, 2 }, pumpkincookie = { "Pumpkin Cookies", 37.5, 0, 15, 10, 2 },
	stuffedeggplant = { "Stuffed Eggplant", 37.5, 3, 5, 15, 2 }, fishsticks = { "Fishsticks", 37.5, 40, 5, 10, 2 },
	honeynuggets = { "Honey Nuggets", 37.5, 20, 5, 15, 2 }, honeyham = { "Honey Ham", 75, 30, 5, 15, 2 },
	dragonpie = { "Dragonpie", 75, 40, 5, 15, 2 }, kabobs = { "Kabobs", 37.5, 3, 5, 15, 2 },
	mandrakesoup = { "Mandrake Soup", 150, 100, 5, 6, 3 }, baconeggs = { "Bacon and Eggs", 75, 20, 5, 20, 2 },
	meatballs = { "Meatballs", 62.5, 3, 5, 10, 0.75 }, bonestew = { "Meaty Stew", 150, 12, 5, 10, 0.75 },
	perogies = { "Pierogi", 37.5, 40, 5, 20, 1 }, turkeydinner = { "Turkey Dinner", 75, 20, 5, 6, 3 },
	ratatouille = { "Ratatouille", 25, 3, 5, 15, 1 }, jammypreserves = { "Fist Full of Jam", 37.5, 3, 5, 15, 0.5 },
	fruitmedley = { "Fruit Medley", 25, 20, 5, 6, 0.5 }, fishtacos = { "Fish Tacos", 37.5, 20, 5, 6, 0.5 },
	waffles = { "Waffles", 37.5, 60, 5, 6, 0.5 }, monsterlasagna = { "Monster Lasagna", 37.5, -20, -20, 6, 0.5 },
	powcake = { "Powdercake", 0, -3, 0, 18750, 0.5 }, unagi = { "Unagi", 18.75, 20, 5, 10, 0.5 }, wetgoop = { "Wet Goop", 0, 0, 0, 6, 0.25 },
}

---------------------------------------------------------------------------------------------------
-- A pretend network: one server, clients that read as much as we let them.

local Net = {}
Net.__index = Net
local function network()
	return setmetatable({ waiting = {}, taken = false, listening = false }, Net)
end
function Net:connect(room)
	local peer = { got = "", room = room or math.huge, open = true }
	self.waiting[#self.waiting + 1] = peer
	return peer
end
function Net:library()
	local net = self
	return {
		gettime = function() return 1000.5 end,
		tcp = function()
			local s = {}
			function s:setoption() return 1 end
			function s:settimeout() return 1 end
			function s:bind(host)
				assert(host == "127.0.0.1", "only this device")
				if net.taken then return nil, "address already in use" end
				net.taken = true
				self.holds = true
				return 1
			end
			function s:listen() net.listening = true return 1 end
			function s:close()
				if self.holds then net.taken, net.listening = false, false end
				return 1
			end
			function s:accept()
				local peer = table.remove(net.waiting, 1)
				if not peer then return nil, "timeout" end
				local c = {}
				function c:setoption() return 1 end
				function c:settimeout() return 1 end
				function c:close() peer.open = false return 1 end
				function c:receive() error("the mod must never read") end
				function c:send(data, from)
					if not peer.open then return nil, "closed", from - 1 end
					local part = data:sub(from, from - 1 + math.min(peer.room, #data))
					peer.got, peer.room = peer.got .. part, peer.room - #part
					local last = from - 1 + #part
					if last < #data then return nil, "timeout", last end
					return last
				end
				return c
			end
			return s
		end,
	}
end

---------------------------------------------------------------------------------------------------
-- The pretend game

local function thing(id, o)
	o = o or {}
	local def = ITEMS[id] or DISHES[id] or { id }
	local c = { inventoryitem = { owner = o.owner } }
	if o.n then c.stackable = { stacksize = o.n } end
	if o.uses then c.finiteuses = { GetPercent = function() return o.uses end } end
	if def[2] then
		c.edible = { GetHunger = function() return def[2] end, GetHealth = function() return def[3] end, GetSanity = function() return def[4] end }
		local life, fresh = def[5] * DAY, o.fresh or 1
		c.perishable = { perishremainingtime = life * fresh, updatetask = {}, GetPercent = function() return fresh end }
	end
	return { prefab = id, components = c, HasTag = function() return false end }
end

local function game(o)
	local G = setmetatable({}, { __index = function(_, k) error("variable '" .. tostring(k) .. "' is not declared", 2) end })
	for _, k in ipairs({ "pairs", "ipairs", "type", "tostring", "tonumber", "math", "table", "string", "pcall", "error", "rawget", "setmetatable", "assert", "select", "next" }) do
		rawset(G, k, _G[k])
	end
	local names, files, log = {}, {}, {}
	for id, d in pairs(ITEMS) do names[id:upper()] = d[1] end
	for id, d in pairs(DISHES) do names[id:upper()] = d[1] end
	local function set(k, v) rawset(G, k, v) end
	set("print", function() end)
	set("os", { clock = os.clock, time = function() return 1766900000 end, date = function() return "2026-12-28 10:00:00 " end })
	set("io", { open = function(path)
		assert(path == "../droiddeck-companion.log", path)
		return { seek = function() return 0 end, close = function() end, write = function(_, text) log[#log + 1] = text end }
	end })
	set("APP_VERSION", "pretend")
	set("TUNING", { TOTAL_DAY_TIME = DAY, PERISH_GROUND_MULT = 1.5, PERISH_FRIDGE_MULT = 0.5, PERISH_WINTER_MULT = 0.75, PERISH_GLOBAL_MULT = 1, BASE_COOK_TIME = 20 })
	set("STRINGS", { NAMES = names, CHARACTER_NAMES = { wilson = "Wilson" } })
	set("IsDLCEnabled", function() return o.dlc or false end)
	set("inGamePlay", not o.menu)

	local slots = {}
	for i, item in ipairs(o.bag or {}) do slots[i] = item end
	local hands = o.hands
	local pack = o.pack and { components = { container = { slots = o.pack, numslots = 8 } } }
	local v = o.me or {}
	local player = { prefab = "wilson", components = {
		health = { currenthealth = v.health or 150, maxhealth = 150, GetMaxHealth = function() return v.maxHealth or 150 end, IsDead = function() return v.health == 0 end },
		hunger = { current = v.hunger or 110, max = 150, hungerrate = 75 / DAY, burnrate = 1, burning = true },
		sanity = { current = v.sanity or 180, max = 200, GetMaxSanity = function() return 200 end, GetRate = function() return (v.sanityPerMinute or 0) / 60 end, IsCrazy = function() return v.insane or false end },
		temperature = { current = v.warmth or 30 },
		eater = { CanEat = function() return true end },
		inventory = { maxslots = 15, itemslots = slots, equipslots = { hands = hands, body = o.body }, overflow = pack, opencontainers = pack and { [pack] = true } or {} },
		builder = { recipes = o.learned or {}, accessible_tech_trees = { SCIENCE = o.machine or 0, MAGIC = 0, ANCIENT = 0, LOST = 0 }, ingredientmod = 1 },
	} }
	function player.components.builder:KnowsRecipe(name)
		for _, known in ipairs(self.recipes) do if known == name then return true end end
		return rawget(G, "Recipes")[name].level.SCIENCE == 0
	end
	local recipes = {}
	for i, r in ipairs(RECIPES) do
		local needs, ids = {}, {}
		for id in pairs(r[4]) do ids[#ids + 1] = id end
		table.sort(ids)
		for _, id in ipairs(ids) do needs[#needs + 1] = { type = id, amount = r[4][id] } end
		recipes[r[1]] = { name = r[1], product = r[1], image = r[1] .. ".tex", tab = { str = r[2] }, level = { SCIENCE = r[3], MAGIC = 0, ANCIENT = 0, LOST = 0 }, ingredients = needs, sortkey = i, numtogive = 1 }
	end
	recipes.scrap = { name = "scrap", is_deconstruction_recipe = true, level = {}, ingredients = {} }
	set("Recipes", recipes)
	set("GetAllRecipes", function() return recipes end)

	local t = o.time or {}
	local segs = t.segs or { 10, 4, 2 }
	local clock = { numcycles = (t.day or 14) - 1 }
	function clock:GetPhase() return t.phase or "day" end
	function clock:GetTimeLeftInEra() return t.left or 150 end
	function clock:GetNormTime()
		local before = ({ day = 0, dusk = segs[1], night = segs[1] + segs[2] })[self:GetPhase()]
		local len = ({ day = segs[1], dusk = segs[2], night = segs[3] })[self:GetPhase()]
		return (before + len - self:GetTimeLeftInEra() / 30) / 16
	end
	function clock:GetDaySegs() return segs[1] end
	function clock:GetDuskSegs() return segs[2] end
	function clock:GetNightSegs() return segs[3] end
	function clock:GetMoonPhase() return t.moon or "threequarter" end
	-- The sky, as the game has it: black at night, bluish under a full moon, black again after lightning.
	local sky = clock:GetPhase() ~= "night" and { x = 0.59, y = 0.59, z = 0.59 } or t.moon == "full" and not t.storm and { x = 0.33, y = 0.48, z = 0.61 } or { x = 0, y = 0, z = 0 }
	clock.currentColour, clock.lerpToColour, clock.lerptimeleft = sky, sky, 0
	local season = { seasonmode = t.mode or "cycle" }
	function season:GetSeason() return t.season or "summer" end
	function season:GetDaysLeftInSeason() return t.seasonLeft or 6.2 end
	function season:GetDaysIntoSeason() return t.seasonDay or 13.8 end
	function season:GetCurrentTemperature() return t.outside or 28 end
	local world = { components = { hounded = { warning = v.hounds or false } } }
	function world:IsCave() return t.place == "caves" end
	function world:IsRuins() return false end
	set("GetClock", function() return clock end)
	set("GetSeasonManager", function() return season end)
	set("GetWorld", function() return world end)
	set("GetPlayer", function() return not o.menu and player or nil end)

	local ingredients, pot = {}, {}
	for id, d in pairs(ITEMS) do
		if d[6] or d.cook then ingredients[d[7] or id] = { tags = d[6] or d.cook } end
	end
	for id, d in pairs(DISHES) do pot[id] = { name = id, hunger = d[2], health = d[3], sanity = d[4], perishtime = d[5] * DAY, cooktime = d[6] } end
	set("require", function(name)
		assert(name == "cooking")
		return { ingredients = ingredients, recipes = { cookpot = pot } }
	end)

	local net = o.net or network()
	if not o.deaf then set("socket", net:library()) end
	local resets = 0
	set("SimReset", function() resets = resets + 1 end)

	local updating = {}
	local entity = { StartWallUpdatingComponent = function(_, c) updating[#updating + 1] = c end }
	local late = {}
	local env = { GLOBAL = G, MODROOT = MOD, print = G.print, math = math, table = table, string = string, type = type, tostring = tostring, pairs = pairs, ipairs = ipairs }
	env.env, env.TheGlobalInstance = env, entity
	env.AddGamePostInit = function(fn) late[#late + 1] = fn end
	env.modimport = function(name) setfenv(assert(loadfile(MOD .. name)), env)() end
	setfenv(assert(loadfile(MOD .. "modmain.lua")), env)()
	for _, fn in ipairs(late) do fn() end

	local self = { G = G, net = net, player = player, log = log, clock = t, options = o }
	function self.run(seconds)
		for _ = 1, seconds * 30 do
			for _, c in ipairs(updating) do if c.OnWallUpdate then c:OnWallUpdate(1 / 30) end end
		end
	end
	function self.resets() return resets end
	function self.stopped() return updating[1].OnWallUpdate == nil end
	function self.logged(text) return table.concat(log):find(text, 1, true) ~= nil end
	return self
end

---------------------------------------------------------------------------------------------------
-- Situations. Each becomes a fixture: exactly what the mod sends for it.

local function camp_bag()
	return { thing("berries", { n = 9, fresh = 0.2 }), thing("cookedmeat", { n = 3, fresh = 0.45 }), thing("carrot", { n = 6, fresh = 0.62 }),
		thing("twigs", { n = 14 }), thing("flint", { n = 5 }), thing("log", { n = 12 }), thing("rocks", { n = 11 }), thing("goldnugget", { n = 2 }), thing("honey", { n = 2, fresh = 0.95 }) }
end
local LEARNED = { "backpack", "spear", "rope", "boards", "cutstone", "cookpot", "shovel", "hammer", "heatrock", "beefalohat" }

local SITUATIONS = {
	["menu"] = function() return { menu = true } end,
	["day"] = function()
		return { bag = camp_bag(), learned = LEARNED, hands = thing("axe", { uses = 0.6 }), pack = { thing("torch", { uses = 0.8 }), thing("cutgrass", { n = 8 }) },
			me = { health = 131, hunger = 92, sanity = 171, sanityPerMinute = 0 }, time = { day = 14, phase = "day", left = 128 } }
	end,
	["dusk-no-light"] = function()
		return { bag = camp_bag(), learned = LEARNED, hands = thing("axe", { uses = 0.6 }), me = { health = 112, hunger = 64, sanity = 148, sanityPerMinute = -5 },
			time = { day = 14, phase = "dusk", left = 70 } }
	end,
	["night"] = function()
		return { bag = camp_bag(), learned = LEARNED, hands = thing("torch", { uses = 0.35 }), me = { health = 104, hunger = 58, sanity = 120, sanityPerMinute = -5 },
			time = { day = 14, phase = "night", left = 45, moon = "full" } }
	end,
	["in-trouble"] = function()
		return { bag = { thing("honey", { n = 2 }), thing("green_cap_cooked", { n = 3, fresh = 0.7 }), thing("berries", { n = 2, fresh = 0.15 }) },
			me = { health = 28, maxHealth = 120, hunger = 11, sanity = 22, sanityPerMinute = -12, insane = true, hounds = true }, time = { day = 23, phase = "day", left = 200, seasonLeft = 0.4 } }
	end,
	["winter-freezing"] = function()
		return { bag = { thing("log", { n = 6 }), thing("cutgrass", { n = 4 }), thing("heatrock", {}), thing("meat", { n = 2, fresh = 0.8 }), thing("torch", { uses = 0.9 }) }, learned = LEARNED,
			me = { health = 96, hunger = 71, sanity = 133, warmth = -3 }, time = { day = 25, phase = "day", left = 60, segs = { 5, 5, 6 }, season = "winter", seasonLeft = 10.8, seasonDay = 4.2, outside = -8, moon = "half" } }
	end,
	["caves"] = function()
		return { bag = { thing("torch", { uses = 0.5 }), thing("cookedmeat", { n = 2, fresh = 0.9 }) }, me = { sanity = 90, sanityPerMinute = -5 }, time = { day = 31, phase = "day", left = 100, place = "caves", mode = "caves", outside = 25 } }
	end,
	["empty-bag"] = function() return { bag = {}, me = {}, time = { day = 1, phase = "day", left = 290, seasonLeft = 19.9, seasonDay = 0.1, moon = "new" } } end,
	["machine-near"] = function()
		return { bag = camp_bag(), machine = 1, learned = { "backpack" }, time = { day = 6, phase = "day", left = 220, seasonLeft = 14.4, seasonDay = 5.6 } }
	end,
	["dlc-on"] = function() return { bag = camp_bag(), dlc = true, time = { day = 3, phase = "day", left = 220, season = "autumn", seasonLeft = 17, seasonDay = 3 } } end,
	["dead"] = function() return { bag = {}, me = { health = 0, hunger = 0, sanity = 60 }, time = { day = 23, phase = "night", left = 30 } } end,
	["second-year"] = function()
		return { bag = camp_bag(), learned = LEARNED, pack = { thing("heatrock", {}), thing("cutgrass", { n = 20 }), thing("beefalowool", { n = 5 }), thing("horn", { n = 1 }) },
			time = { day = 50, phase = "day", left = 200, seasonLeft = 5.6, seasonDay = 14.4 } }
	end,
}

-- Fixtures that open on another page than Now: the page looks at the first word of the name.
for name, situation in pairs({
	["food-day"] = "day", ["food-one-more"] = "in-trouble", ["food-none"] = "empty-bag", ["food-expansion"] = "dlc-on",
	["craft-day"] = "day", ["craft-machine"] = "machine-near", ["craft-nothing"] = "empty-bag",
	["season-new"] = "day", ["season-told-new"] = "day", ["season-seen"] = "second-year", ["season-summer"] = "winter-freezing",
}) do
	SITUATIONS[name] = SITUATIONS[situation]
end

---------------------------------------------------------------------------------------------------

local function selftest()
	local function check(ok, what) if not ok then error(what, 2) end end
	local function count(text, what) return select(2, text:gsub(what, "")) end

	-- Nobody connected: nothing of the player is read.
	local g = game(SITUATIONS.day())
	local reads = 0
	local hunger = g.player.components.hunger
	g.player.components.hunger = setmetatable({}, { __index = function(_, k) reads = reads + 1 return hunger[k] end })
	g.run(20)
	check(g.net.listening and reads == 0, "it reads without a listener")

	-- hello comes first, unchanged topics are not repeated, silence brings a beat.
	local peer = g.net:connect()
	g.run(10)
	check(peer.got:match('^{"t":"hello"'), "hello is not first")
	check(count(peer.got, '"t":"bag"') == 1, "an unchanged bag was sent again")
	check(count(peer.got, '"t":"beat"') >= 3, "no beat")

	-- A newcomer gets everything again; a third one replaces the oldest.
	local second = g.net:connect()
	g.run(2)
	check(second.got:match('^{"t":"hello"') and second.got:find('"t":"book"'), "a newcomer misses topics")
	local third = g.net:connect()
	g.run(2)
	check(not peer.open and second.open and third.open, "the oldest is not replaced")

	-- A reader that is late gets whole lines later; one that never reads is dropped and does not hold up the game.
	g = game(SITUATIONS.day())
	local slow = g.net:connect(700)
	g.run(3)
	check(#slow.got == 700, "it did not wait for room")
	slow.room = math.huge
	g.run(1)
	for line in slow.got:gmatch("[^\n]+") do check(line:match("^{.*}$"), "a line was torn: " .. line:sub(1, 60)) end
	local dead = g.net:connect(10)
	g.run(2)
	for i = 1, 400 do
		g.player.components.inventory.itemslots[10] = thing("log", { n = i })
		g.run(1)
	end
	check(not dead.open and slow.open, "a reader that never reads is not dropped")

	-- Odd values: only they are missing, and the log names them once.
	g = game(SITUATIONS.day())
	g.player.components.hunger.current = 0 / 0
	g.player.components.sanity.GetRate = function() error("changed in an update") end
	peer = g.net:connect()
	g.run(5)
	check(peer.got:find('"maxHunger":150') and not peer.got:find('"hunger":nan'), "an odd number spoiled the rest")
	check(peer.got:find('"sanity":171') and peer.got:find('"t":"bag"'), "one failed read took others with it")
	check(g.logged("left out hunger") and g.logged("could not read sanity"), "nothing in the log")
	check(count(table.concat(g.log), "left out hunger") == 1, "the log repeats itself")

	-- The time as sent for a pretend clock and season.
	local function time_of(time)
		local pretend = game({ bag = {}, time = time })
		local reader = pretend.net:connect()
		pretend.run(2)
		return reader.got:match('{"t":"time"[^\n]*')
	end

	-- A full moon lights the night, until lightning turns the sky black. While the sky fades, its goal counts.
	check(time_of({ phase = "night", moon = "full" }):find('"moonlit":true'), "a full moon gives no light")
	check(not time_of({ phase = "night", moon = "full", storm = true }):find("moonlit"), "a storm does not darken the full moon")
	check(not time_of({ phase = "night" }):find("moonlit") and not time_of({ phase = "dusk", moon = "full" }):find("moonlit"), "moonlit without need")
	g = game({ bag = {}, time = { phase = "night", moon = "full" } })
	g.G.GetClock().lerpToColour, g.G.GetClock().lerptimeleft = { x = 0, y = 0, z = 0 }, 1
	peer = g.net:connect()
	g.run(2)
	check(not peer.got:find("moonlit"), "a sky that is going black counts as light")

	-- Seasons stand still only once the last one has come.
	for _, case in ipairs({ { "cycle", "winter" }, { "endlesssummer", "winter" }, { "endlesswinter", "summer" } }) do
		local got = time_of({ mode = case[1], season = case[2], seasonLeft = 7, seasonDay = 3 })
		check(got:find('"seasonLeft":7,"seasonDay":3') and not got:find("seasonFixed"), case[1] .. " in " .. case[2] .. " is not over")
	end
	for _, case in ipairs({ { "endlesssummer", "summer" }, { "endlesswinter", "winter" }, { "alwayssummer", "summer" }, { "alwayswinter", "winter" } }) do
		local got = time_of({ mode = case[1], season = case[2] })
		check(got:find('"seasonFixed":true') and not got:find("seasonLeft"), case[1] .. " in " .. case[2] .. " is for good")
	end

	-- The meters round up, as the game's own do.
	g = game({ bag = {}, me = { health = 0.4, hunger = 91.3, sanity = 120.2 } })
	peer = g.net:connect()
	g.run(2)
	check(peer.got:find('"health":1,') and peer.got:find('"hunger":92,') and peer.got:find('"sanity":121,'), "other numbers than on the game's meters")

	-- Names with quotes and line breaks stay valid.
	g = game(SITUATIONS.day())
	g.G.STRINGS.NAMES.LOG = 'Lo"g\n\1'
	peer = g.net:connect()
	g.run(3)
	check(peer.got:find('Lo\\"g\\n\\u0001', 1, true), "text is not escaped")

	-- Three errors in a row: it stops, frees the port, and the game goes on.
	g = game(SITUATIONS.day())
	peer = g.net:connect()
	g.run(2)
	g.G.GetPlayer = function() error("broken") end
	g.run(5)
	check(g.stopped() and not g.net.taken and g.logged("stopped after three errors"), "it does not stop")

	-- One topic that keeps failing goes off by itself, also between good reads of the meters.
	g = game(SITUATIONS.day())
	g.player.components.builder.recipes = nil
	peer = g.net:connect()
	g.run(60)
	check(not g.stopped() and count(table.concat(g.log), "error in book") == 3 and g.logged("book is off"), "a broken recipe book does not go off")
	check(peer.got:find('"t":"bag"') and peer.got:find('"t":"dishes"') and not peer.got:find('"t":"book"'), "it took other topics with it")

	-- One that breaks later: the page must forget the last bag, so a new session brings everything but the bag.
	g = game(SITUATIONS.day())
	peer = g.net:connect()
	g.run(3)
	local before = #peer.got
	g.player.components.inventory.itemslots = 5
	g.run(20)
	local since_then = peer.got:sub(before + 1)
	check(g.logged("bag is off") and since_then:find('^.*"t":"hello".*"t":"me".*"t":"book"') and not since_then:find('"t":"bag"'), "an old bag stays on the page")
	check(since_then:match('"session":"([^"]+)"[^\n]*\n$') ~= peer.got:match('"session":"([^"]+)"'), "the session is the same")

	-- A new world: the port is free before the game's own reset runs, and the next state gets it.
	g = game(SITUATIONS.day())
	peer = g.net:connect()
	g.run(2)
	g.G.SimReset({ a = 1 })
	check(g.resets() == 1 and not g.net.taken and not peer.open, "the port is still taken after a reset")
	g.run(10)
	check(not g.net.taken, "the old world takes the port again")
	local options = SITUATIONS.night()
	options.net = g.net
	local after = game(options)
	after.run(6)
	check(after.net.listening, "the next world has no port")

	-- Port taken: it says so, tries again, and gets it later.
	options = SITUATIONS.day()
	options.net = network()
	options.net.taken = true
	g = game(options)
	g.run(12)
	check(g.logged("is not free"), "no word about the port")
	options.net.taken = false
	g.run(6)
	check(options.net.listening, "it gave up on the port")

	-- No sockets at all: one line in the log, and nothing runs.
	options = SITUATIONS.day()
	options.deaf = true
	g = game(options)
	g.run(3)
	check(g.logged("no sockets"), "it needs sockets to load")

	print("ok")
end

if arg[1] == "selftest" then
	selftest()
elseif arg[1] == "list" then
	local names = {}
	for name in pairs(SITUATIONS) do names[#names + 1] = name end
	table.sort(names)
	print(table.concat(names, "\n"))
else
	local g = game(assert(SITUATIONS[arg[2]], "no such situation")())
	local peer = g.net:connect()
	g.run(2)
	io.write((peer.got:gsub('{"t":"beat"[^\n]*\n', "")))
end
