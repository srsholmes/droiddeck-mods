-- Reads your character, the clock and your bags, and sends them to DroidDeck on this device.
-- Every message is described in src/protocol.ts of the companion. The one thing it changes is what the player chose on the page:
-- the clock and the meters are not drawn while the companion is there. Nothing of that goes into a save.
--
-- DroidDeck connects to us (127.0.0.1 only). The port has no secret, so of what comes in only one short command counts, and in it
-- only the words of HIDES. Everything else is dropped unread.
-- All of it runs on the game's own thread: sockets never wait, and with nobody connected nothing is read.

local G = GLOBAL
local pcall, rawget, next = G.pcall, G.rawget, G.next
local floor = math.floor

local EXPORTER = "0.1.4"
local PROTOCOL = 1
local HOST, PORT = "127.0.0.1", 27475
local LOG_FILE = "../droiddeck-companion.log"
local LOG_LIMIT = 64 * 1024
local MAX_BEHIND = 256 * 1024
local SLOW_MS = 8
local HIDES = { "clock", "meters" }
local MAX_WORD = 512 -- bytes of one line from the page, and of one look at a connection
local FORGET = 15 -- seconds without a word from the page until everything shows again
local DAY = 480 -- seconds in a game day; replaced by the game's own number at start

local C = {}
DroidDeckCompanion = C

-- The game raises an error for unknown globals, so look without touching.
local function global(name)
	return rawget(G, name)
end

---------------------------------------------------------------------------------------------------
-- Log: a short file in the game's folder, and the game's own log.

local function log(text)
	local line = "[droiddeck-companion] " .. text
	pcall(print, line)
	pcall(function()
		local io, os = global("io"), global("os")
		if not io then return end
		local file = io.open(LOG_FILE, "a")
		if not file then return end
		if (file:seek("end") or 0) > LOG_LIMIT then
			file:close()
			file = io.open(LOG_FILE, "w")
			if not file then return end
		end
		file:write((os and os.date("%Y-%m-%d %H:%M:%S ") or "") .. text .. "\n")
		file:close()
	end)
end

local said = {}
local function once(key, text)
	if said[key] then return end
	said[key] = true
	log(text)
end

---------------------------------------------------------------------------------------------------
-- JSON. A value of the wrong kind is left out and named once in the log; nothing else is lost with it.

local escapes = { ['"'] = '\\"', ["\\"] = "\\\\", ["\n"] = "\\n", ["\r"] = "\\r", ["\t"] = "\\t" }
local function quote(s)
	return '"' .. s:gsub('[%c"\\]', function(c)
		return escapes[c] or string.format("\\u%04x", c:byte())
	end) .. '"'
end

local function odd(key, value)
	once("odd " .. key, "left out " .. key .. ": unexpected value " .. tostring(value) .. " (" .. type(value) .. ")")
end

local Object = {}
Object.__index = Object
local function object()
	return G.setmetatable({}, Object)
end

function Object:raw(key, json)
	if json then self[#self + 1] = quote(key) .. ":" .. json end
	return self
end

-- step: round to this, so tiny changes do not send a new message
function Object:num(key, value, step)
	if value == nil then return self end
	if type(value) ~= "number" or value ~= value or value >= math.huge or value <= -math.huge then
		odd(key, value)
		return self
	end
	step = step or 1
	local text = string.format("%.3f", floor(value / step + 0.5) * step):gsub("0+$", ""):gsub("%.$", "")
	if text == "-0" then text = "0" end
	return self:raw(key, text)
end

function Object:str(key, value)
	if value == nil or value == "" then return self end
	if type(value) ~= "string" then
		odd(key, value)
		return self
	end
	return self:raw(key, quote(value))
end

function Object:yes(key, value)
	if value then self:raw(key, "true") end
	return self
end

function Object:json()
	return "{" .. table.concat(self, ",") .. "}"
end

local function array(parts)
	return "[" .. table.concat(parts, ",") .. "]"
end

-- Runs one small read. If the game's scripts differ from what we expect, only this value is missing.
local function try(what, fn, ...)
	local ok, a, b = pcall(fn, ...)
	if ok then return a, b end
	once("try " .. what, "could not read " .. what .. ": " .. tostring(a))
end

---------------------------------------------------------------------------------------------------
-- Reading the game

local function player()
	if not global("inGamePlay") then return nil end
	local get = global("GetPlayer")
	local p = get and get()
	return p and p.components and p or nil
end

local function world()
	local get = global("GetWorld")
	return get and get()
end

local function display_name(prefab)
	local strings = global("STRINGS")
	local name = strings and strings.NAMES and strings.NAMES[string.upper(prefab)]
	return type(name) == "string" and name or nil
end

local function image_of(prefab, inst)
	local item = inst and inst.components and inst.components.inventoryitem
	return item and item.imagename or prefab
end

local function cookbook()
	return G.require("cooking")
end

local aliases = { cookedsmallmeat = "smallmeat_cooked", cookedmonstermeat = "monstermeat_cooked", cookedmeat = "meat_cooked" }

local function cook_tags(prefab)
	local as = aliases[prefab] or prefab
	local data = cookbook().ingredients[as]
	if not data then return nil end
	local tags = object()
	local names = {}
	for tag in pairs(data.tags) do names[#names + 1] = tag end
	table.sort(names)
	for _, tag in ipairs(names) do tags:num(tag, data.tags[tag], 0.001) end
	return tags:json(), as ~= prefab and as or nil
end

local hidden = {} -- what the game does not draw now, for the page

local function read_hello()
	local p = player()
	local o = object():str("exporter", EXPORTER):str("game", global("APP_VERSION")):str("stage", p and "world" or "menu")
	local enabled = global("IsDLCEnabled")
	if enabled then
		for id = 1, 3 do
			local ok, on = pcall(enabled, id)
			if ok and on then
				o:yes("dlc", true)
				break
			end
		end
	end
	if #hidden > 0 then
		local names = {}
		for i, name in ipairs(hidden) do names[i] = quote(name) end
		o:raw("hidden", array(names))
	end
	return o:json()
end

-- The number on the game's own meters (widgets/badge.lua): the same sum, so it rounds the same way.
local function on_meter(value, max)
	return math.ceil(value / max * max)
end

local function read_me()
	local p = player()
	if not p then return nil end
	local c, o = p.components, object()
	local strings = global("STRINGS")
	try("your name", function()
		o:str("name", strings.CHARACTER_NAMES[p.prefab] or p.prefab)
	end)
	try("health", function()
		local h = c.health
		o:num("health", on_meter(h.currenthealth, h.maxhealth)):num("maxHealth", h:GetMaxHealth())
		if h.maxhealth and h.maxhealth > h:GetMaxHealth() then o:num("fullHealth", h.maxhealth) end
		o:yes("dead", h:IsDead())
	end)
	try("hunger", function()
		local h = c.hunger
		o:num("hunger", on_meter(h.current, h.max)):num("maxHunger", h.max)
		if h.burning then o:num("hungerPerDay", h.hungerrate * (h.burnrate or 1) * DAY, 0.1) end
	end)
	try("sanity", function()
		local s = c.sanity
		o:num("sanity", on_meter(s.current, s.max)):num("maxSanity", s:GetMaxSanity())
		if s.max > s:GetMaxSanity() then o:num("fullSanity", s.max) end
		o:num("sanityPerMinute", s:GetRate() * 60, 0.5):yes("insane", s:IsCrazy())
	end)
	try("body temperature", function()
		if c.temperature then o:num("warmth", c.temperature.current) end
	end)
	try("hounds", function()
		local w = world()
		o:yes("hounds", w and w.components.hounded and w.components.hounded.warning)
	end)
	-- A campfire, a lamp or a cave's entrance: what the game itself asks before something in the dark attacks.
	try("the light on you", function()
		if G.GetClock():GetPhase() == "night" or world():IsCave() then o:yes("lit", p.LightWatcher:IsInLight()) end
	end)
	return o:json()
end

local function read_time()
	if not player() then return nil end
	local o = object()
	try("the clock", function()
		local clock = G.GetClock()
		o:num("day", clock.numcycles + 1):str("phase", clock:GetPhase()):num("left", clock:GetTimeLeftInEra())
		o:num("at", clock:GetNormTime(), 0.005)
		o:num("daySegs", clock:GetDaySegs()):num("duskSegs", clock:GetDuskSegs()):num("nightSegs", clock:GetNightSegs())
		o:str("moon", clock:GetMoonPhase())
	end)
	-- Lightning turns the sky of a full moon night black, so look at the sky itself. While it fades, where it is going counts.
	-- Clouds take up to a quarter of it at night, and the player needs 0.075.
	try("the moonlight", function()
		local clock = G.GetClock()
		if clock:GetPhase() ~= "night" or clock:GetMoonPhase() ~= "full" or world():IsCave() then return end
		local sky = clock.lerptimeleft > 0 and clock.lerpToColour or clock.currentColour
		o:yes("moonlit", sky.y > 0.15)
	end)
	try("the place", function()
		local w = world()
		o:str("place", w:IsCave() and (w:IsRuins() and "ruins" or "caves") or "surface")
	end)
	try("the season", function()
		local s = G.GetSeasonManager()
		if not s then return end
		o:str("season", s:GetSeason())
		-- "endlesssummer" starts with a winter that ends, "endlesswinter" with a summer.
		local mode, now = s.seasonmode, s:GetSeason()
		if mode == "cycle" or (mode == "endlesssummer" and now == "winter") or (mode == "endlesswinter" and now == "summer") then
			o:num("seasonLeft", s:GetDaysLeftInSeason(), 0.1):num("seasonDay", s:GetDaysIntoSeason(), 0.1)
		else
			o:yes("seasonFixed", true)
		end
		o:num("outside", s:GetCurrentTemperature())
	end)
	return o:json()
end

-- The game's own rule from components/perishable.lua: seconds until this is rotten if it stays where it is.
local function time_to_rot(inst, perishable)
	local tuning, speed = G.TUNING, 1
	local item = inst.components.inventoryitem
	local owner = item and item.owner
	if not owner then
		speed = tuning.PERISH_GROUND_MULT
	elseif owner:HasTag("fridge") then
		speed = tuning.PERISH_FRIDGE_MULT
	elseif owner:HasTag("spoiler") then
		speed = tuning.PERISH_GROUND_MULT
	end
	local season = G.GetSeasonManager()
	if season and season:GetCurrentTemperature() < 0 then speed = speed * tuning.PERISH_WINTER_MULT end
	speed = speed * tuning.PERISH_GLOBAL_MULT
	return speed > 0 and perishable.perishremainingtime / speed or nil
end

local function read_item(inst, where, p)
	local c, id = inst.components, inst.prefab
	if type(id) ~= "string" then return nil end
	local o = object():str("id", id):str("name", display_name(id)):str("where", where)
	local image = image_of(id, inst)
	if image ~= id then o:str("image", image) end
	o:num("n", c.stackable and c.stackable.stacksize or 1)
	if c.perishable then
		try("freshness", function()
			o:num("fresh", c.perishable:GetPercent(), 0.01)
			if c.perishable.updatetask then o:num("rots", time_to_rot(inst, c.perishable), 10) end
		end)
	end
	local uses = c.finiteuses or c.fueled
	if uses and uses.GetPercent then o:num("uses", uses:GetPercent(), 0.01) end
	if c.edible and p.components.eater and p.components.eater:CanEat(inst) then
		try("food value", function()
			o:num("hunger", c.edible:GetHunger(p), 0.1):num("health", c.edible:GetHealth(p), 0.1):num("sanity", c.edible:GetSanity(p), 0.1)
		end)
	end
	local tags, as = try("cooking values", cook_tags, id)
	if tags then o:raw("cook", tags):str("cookAs", as) end
	return o:json()
end

local function read_bag()
	local p = player()
	local inv = p and p.components.inventory
	if not inv then return nil end
	local items, seen = {}, {}
	local function add(inst, where)
		if not inst or seen[inst] or not inst.components then return end
		seen[inst] = true
		items[#items + 1] = try("an item", read_item, inst, where, p)
	end
	local function add_slots(container, where)
		if not container or not container.slots then return end
		for slot = 1, container.numslots or 0 do add(container.slots[slot], where) end
	end
	for slot = 1, inv.maxslots or 0 do add(inv.itemslots[slot], "bag") end
	add(inv.activeitem, "bag")
	try("the backpack", function()
		if inv.overflow then add_slots(inv.overflow.components.container, "pack") end
	end)
	try("open boxes", function()
		for box in pairs(inv.opencontainers or {}) do
			local container = box.components and box.components.container
			if container and not container.excludefromcrafting and box ~= inv.overflow then add_slots(container, "box") end
		end
	end)
	for _, slot in ipairs({ "hands", "body", "head" }) do add(inv.equipslots and inv.equipslots[slot], "worn") end
	return object():raw("items", array(items)):json()
end

-- Recipes are only read again when you learned something or stand at another machine.
local function book_key(builder)
	local trees, parts = builder.accessible_tech_trees or {}, {}
	for tree, level in pairs(trees) do parts[#parts + 1] = tostring(tree) .. tostring(level) end
	table.sort(parts)
	return table.concat(parts, " ") .. "|" .. #builder.recipes .. "|" .. tostring(builder.freebuildmode) .. "|" .. tostring(builder.ingredientmod)
end

local function read_book()
	local p = player()
	local builder = p and p.components.builder
	if not builder then return nil end
	local trees, list = builder.accessible_tech_trees or {}, {}
	for name, recipe in pairs(G.GetAllRecipes()) do
		try("recipe " .. tostring(name), function()
			if recipe.is_deconstruction_recipe or not recipe.tab then return end
			local knows, near = builder:KnowsRecipe(name), true
			for tree, level in pairs(recipe.level) do
				if level > 0 and level > (trees[tree] or 0) then near = false end
			end
			if not near and (not knows or recipe.nounlock) then return end
			local needs = {}
			for _, need in ipairs(recipe.ingredients) do
				needs[#needs + 1] = object():str("id", need.type):str("name", display_name(need.type))
					:num("n", math.max(1, math.ceil(need.amount * (builder.ingredientmod or 1)))):json()
			end
			local product = recipe.product or name
			local o = object():str("id", name):str("name", display_name(name) or display_name(product))
			local image = type(recipe.image) == "string" and recipe.image:gsub("%.tex$", "") or name
			if image ~= name then o:str("image", image) end
			o:str("tab", recipe.tab.str):raw("needs", array(needs)):yes("new", not knows)
			if (recipe.numtogive or 1) > 1 then o:num("gives", recipe.numtogive) end
			list[#list + 1] = { recipe.sortkey or 0, o:json() }
		end)
	end
	table.sort(list, function(a, b) return a[1] < b[1] end)
	for i, entry in ipairs(list) do list[i] = entry[2] end
	return object():raw("recipes", array(list)):json()
end

-- Things worth fetching for one more dish. The page only suggests these when you carry the other three.
local FETCH = { "berries", "carrot", "smallmeat", "meat", "bird_egg", "honey", "twigs", "froglegs", "fish" }

local function read_dishes()
	if not player() then return nil end
	local book, ids, dishes, fetch = cookbook(), {}, {}, {}
	for id in pairs(book.recipes.cookpot) do ids[#ids + 1] = id end
	table.sort(ids)
	local base = G.TUNING.BASE_COOK_TIME
	for _, id in ipairs(ids) do
		local dish = book.recipes.cookpot[id]
		local o = object():str("id", id):str("name", display_name(id))
		o:num("hunger", dish.hunger, 0.1):num("health", dish.health, 0.1):num("sanity", dish.sanity, 0.1)
		if dish.perishtime then o:num("keeps", dish.perishtime / DAY, 0.1) end
		if base and dish.cooktime then o:num("cooks", base * dish.cooktime) end
		dishes[#dishes + 1] = o:json()
	end
	for _, id in ipairs(FETCH) do
		local tags = cook_tags(id)
		if tags then fetch[#fetch + 1] = object():str("id", id):str("name", display_name(id)):raw("cook", tags):json() end
	end
	return object():raw("dishes", array(dishes)):raw("fetch", array(fetch)):json()
end

---------------------------------------------------------------------------------------------------
-- Hiding parts of the game's own screen, with the Hide and Show of its widgets.

-- The three meters one by one, not the panel they sit in: Woodie's beaver hides and shows that panel itself, and in the
-- expansions it also holds how wet you are and the state of your boat, which the page does not show.
-- The clock is left alone under the ground, where the base game hides it itself.
local function widgets_of(name)
	local p = player()
	local controls = p and p.HUD and p.HUD.controls
	if not controls then return {} end
	if name == "clock" then return world():IsCave() and {} or { controls.clock } end
	local status = controls.status
	return { status.heart, status.stomach, status.brain }
end

local ours = {} -- widgets that we hid. One that the game had hidden already is not ours, so it is not ours to show either.

local function show(widget)
	ours[widget] = nil
	pcall(function()
		if widget.inst:IsValid() and not widget.shown then widget:Show() end
	end)
end

local function show_all()
	for widget in pairs(ours) do show(widget) end -- clearing the entry you are at is allowed in Lua
	hidden = {}
end

local function hide(names)
	if #names == 0 and next(ours) == nil and #hidden == 0 then return end
	local wanted, done = {}, {}
	for _, name in ipairs(names) do
		local widgets = widgets_of(name)
		for _, widget in ipairs(widgets) do
			wanted[widget] = true
			if widget.shown then
				ours[widget] = true
				widget:Hide()
			end
		end
		if #widgets > 0 then done[#done + 1] = name end
	end
	for widget in pairs(ours) do
		if not wanted[widget] then show(widget) end
	end
	hidden = done
end

---------------------------------------------------------------------------------------------------
-- Sending

local ORDER = { "hello", "me", "time", "dishes", "book", "bag" }
local latest = {} -- topic -> JSON of its fields
local clients = {}
local server, socket, session, seq = nil, nil, nil, 0
local quiet = 0
local asked = nil -- the page's last choice: { client, names, age }

local function line_for(topic, json)
	seq = seq + 1
	local head = string.format('{"t":"%s","v":%d,"session":%s,"seq":%d', topic, PROTOCOL, quote(session), seq)
	return head .. ((json == nil or json == "{}") and "}" or "," .. json:sub(2)) .. "\n"
end

local function drop(client, why)
	for i, other in ipairs(clients) do
		if other == client then
			table.remove(clients, i)
			break
		end
	end
	if asked and asked.client == client then asked = nil end
	pcall(client.sock.close, client.sock)
	log("connection closed: " .. why)
end

local function flush(client)
	while client.first <= client.last do
		local line = client.queue[client.first]
		local sent, err, partial = client.sock:send(line, client.offset + 1)
		client.offset = sent or partial or client.offset
		if client.offset >= #line then
			client.behind = client.behind - #line
			client.queue[client.first] = nil
			client.first, client.offset = client.first + 1, 0
		elseif err == "timeout" then
			return
		elseif not sent then
			return drop(client, tostring(err))
		end
	end
end

-- Exactly what the page kit's send() writes, or nothing.
local function read_command(line)
	local version, parts = line:match('^{"c":"hide","v":(%d+),"id":%d+,"args":{"parts":%[([%a",]*)%]}}\r?$')
	if version ~= tostring(PROTOCOL) then return nil end
	local names = {}
	for _, name in ipairs(HIDES) do
		if parts:find('"' .. name .. '"', 1, true) then names[#names + 1] = name end
	end
	return names
end

-- One small look, which never waits. A line that is too long is skipped up to its end. Returns false when the connection is gone.
local function listen(client)
	local data, err, partial = client.sock:receive(MAX_WORD)
	data = data or partial or ""
	for piece, ending in data:gmatch("([^\n]*)(\n?)") do
		if client.heard then
			client.heard = #client.heard + #piece <= MAX_WORD and client.heard .. piece or nil
		end
		if ending == "\n" then
			local names = client.heard and read_command(client.heard)
			if names then asked = { client = client, names = names, age = 0 } end
			client.heard = ""
		end
	end
	return err == nil or err == "timeout", err
end

local function push(client, line)
	client.last = client.last + 1
	client.queue[client.last] = line
	client.behind = client.behind + #line
end

local function publish(topic, json)
	if not json or latest[topic] == json then return end
	latest[topic] = json
	local line = line_for(topic, json)
	for _, client in ipairs(clients) do push(client, line) end
	quiet = 0
end

local function accept()
	local sock = server and server:accept()
	if not sock then return false end
	sock:settimeout(0)
	pcall(sock.setoption, sock, "tcp-nodelay", true)
	if #clients >= 2 then drop(clients[1], "a newer one took its place") end
	local client = { sock = sock, queue = {}, first = 1, last = 0, offset = 0, behind = 0, heard = "" }
	clients[#clients + 1] = client
	log("DroidDeck connected")
	return client
end

local function open_port()
	local made, err = socket.tcp()
	if not made then return nil, err end
	pcall(made.setoption, made, "reuseaddr", true)
	local ok
	ok, err = made:bind(HOST, PORT)
	if ok then ok, err = made:listen(2) end
	if not ok then
		made:close()
		return nil, err
	end
	made:settimeout(0)
	return made
end

local function close_all()
	asked = nil
	show_all()
	for i = #clients, 1, -1 do pcall(clients[i].sock.close, clients[i].sock) end
	clients = {}
	if server then pcall(server.close, server) end
	server = nil
end

---------------------------------------------------------------------------------------------------
-- The loop, on the game's wall clock: it also runs while the game is paused or the map is open.

local since = { listen = 0, accept = 0, hide = 0, fast = 0, slow = 0, port = 0 }
local pace, port_tries, book_was, last_stage = 1, 0, nil, nil
local closing = false
local forget = false -- a topic that was sent went off: the page must not show the last one for ever
local failed = {} -- topic -> failures in a row, or "off"

-- Sends one topic that the page can do without. Three failures in a row turn off this topic only.
local function part(topic, read)
	if failed[topic] == "off" then return end
	local ok, slow = pcall(read)
	if ok then
		failed[topic] = nil
		return slow
	end
	failed[topic] = (failed[topic] or 0) + 1
	log("error in " .. topic .. ": " .. tostring(slow))
	if failed[topic] < 3 then return end
	failed[topic] = "off"
	log(topic .. " is off after three errors in a row; the rest goes on")
	forget = forget or latest[topic] ~= nil
end

local function timed(what, fn)
	local clock = global("os") and G.os.clock
	local from = clock and clock() or 0
	local result = fn()
	local ms = clock and (clock() - from) * 1000 or 0
	if ms > SLOW_MS then
		once("slow " .. what, string.format("slow read: %s took %.0f ms", what, ms))
		return result, true
	end
	return result
end

local function read_fast()
	if forget then
		-- A new session makes the page forget everything; then all that still works is sent again, hello first.
		forget, session, latest = false, session .. "x", {}
		since.slow = 60
	end
	local hello = read_hello()
	if player() == nil and last_stage == "world" then latest = {} end
	last_stage = player() and "world" or "menu"
	publish("hello", hello)
	local me, slow = timed("your meters", read_me)
	publish("me", me)
	publish("time", read_time())
	return slow
end

local function read_slow()
	local p = player()
	if not p then return end
	if not latest.dishes then part("dishes", function() publish("dishes", timed("dishes", read_dishes)) end) end
	local builder = p.components.builder
	if builder then
		part("book", function()
			local key = book_key(builder)
			if key ~= book_was or not latest.book then
				publish("book", timed("recipes", read_book))
				book_was = key
			end
		end)
	end
	return part("bag", function()
		local bag, slow = timed("your bags", read_bag)
		publish("bag", bag)
		return slow
	end)
end

local NOTHING = {}

-- A part is only hidden while the page can show it itself.
local function can_show(name)
	local json = name == "clock" and latest.time or latest.me
	if last_stage ~= "world" or not json then return false end
	for _, field in ipairs(name == "clock" and { "day", "phase", "left" } or { "health", "hunger", "sanity" }) do
		if not json:find('"' .. field .. '":', 1, true) then return false end
	end
	return true
end

local hiding_was = NOTHING

-- Twice a second, and at once when the choice changes.
local function update_hiding(dt)
	if asked then
		asked.age = asked.age + dt
		if asked.age >= FORGET then asked = nil end
	end
	local names = asked and asked.names or NOTHING
	if table.concat(names, " ") == table.concat(hiding_was, " ") and since.hide < 0.5 then return end
	since.hide, hiding_was = 0, names
	local wanted = {}
	for _, name in ipairs(names) do
		if can_show(name) then wanted[#wanted + 1] = name end
	end
	local done = false
	part("hiding", function()
		hide(wanted)
		done = true
	end)
	if not done then show_all() end
end

-- Returns true when it really read the game, so an idle frame does not count as a success.
local function step(dt)
	if closing then return end
	for key, value in pairs(since) do since[key] = value + dt end
	if not server then
		if port_tries > 24 or since.port < 5 then return end
		since.port, port_tries = 0, port_tries + 1
		local err
		server, err = open_port()
		if not server then
			once("port", "port " .. PORT .. " is not free: " .. tostring(err) .. ". Trying again for 2 minutes")
			if port_tries > 24 then log("gave up on the port; the game goes on without the companion") end
			return
		end
		log("listening on " .. HOST .. ":" .. PORT)
	end
	if since.accept >= 1 then
		since.accept = 0
		local client = accept()
		if client then
			-- A newcomer first gets the latest of everything, hello first.
			for _, topic in ipairs(ORDER) do
				if latest[topic] then push(client, line_for(topic, latest[topic])) end
			end
			since.fast, since.slow = 60, 60
		end
	end
	if since.listen >= 0.1 then
		since.listen = 0
		for i = #clients, 1, -1 do
			local client = clients[i]
			local open, err = listen(client)
			if not open then drop(client, tostring(err)) end
		end
	end
	update_hiding(dt)
	if #clients == 0 then return end
	quiet = quiet + dt
	local slow, worked
	if since.fast >= 0.5 * pace then
		since.fast = 0
		slow, worked = read_fast(), true
	end
	if since.slow >= 1 * pace then
		since.slow = 0
		slow = read_slow() or slow
	end
	if slow and pace == 1 then
		pace = 2
		log("reading half as often from now on")
	end
	if quiet >= 2 then
		quiet = 0
		local line = line_for("beat")
		for _, client in ipairs(clients) do push(client, line) end
	end
	for i = #clients, 1, -1 do
		local client = clients[i]
		flush(client)
		if client.behind > MAX_BEHIND then drop(client, "it stopped listening") end
	end
	return worked
end

function C.start(entity)
	socket = global("socket")
	if not (socket and socket.tcp) then
		log("this build of the game has no sockets; nothing to do")
		return
	end
	local tuning, os = global("TUNING"), global("os")
	DAY = tuning and tuning.TOTAL_DAY_TIME or DAY
	session = string.format("%d-%d", os and os.time() or 0, math.floor((socket.gettime and socket.gettime() or 0) * 1000) % 1000000)
	log("started, version " .. EXPORTER .. ", game " .. tostring(global("APP_VERSION")))
	since.port, since.accept = 5, 1

	local failures = 0
	local component = {}
	function component:OnWallUpdate(dt)
		local ok, result = pcall(step, dt)
		if ok then
			if result then failures = 0 end
			return
		end
		failures = failures + 1
		log("error: " .. tostring(result))
		if failures >= 3 then
			component.OnWallUpdate = nil
			close_all()
			log("stopped after three errors in a row; the game goes on without the companion")
		end
	end

	-- The game drops this whole Lua state for every new world. Give the port back first.
	local reset = global("SimReset")
	if reset then
		G.SimReset = function(...)
			closing = true -- the game may run some more frames of this world: do not take the port again
			pcall(close_all)
			return reset(...)
		end
	end

	entity:StartWallUpdatingComponent(component)
end
