-- Checks dry-run.lua against the real game, without a window: loads the game's own Lua files from a folder outside this repo,
-- starts a run, and for many tables compares what we say with what the hand then scores when the game plays it.
--
--   luajit game-src/real-game.lua <folder with the game's .lua files> [seed] [first table] [last table] [seconds]
--
-- Balatro.exe is also a zip; `unzip Balatro.exe '*.lua'` gives the folder. None of it belongs in this repo.

local DIR, SEED, FIRST, LAST, SECONDS = arg[1], tonumber(arg[2] or 1), tonumber(arg[3] or 1), tonumber(arg[4] or 150), tonumber(arg[5] or 50)
io.stdout:setvbuf("line")
local HERE = arg[0]:match("^(.*)/game%-src/") or "."
if not DIR then print("which folder?") os.exit(2) end
package.path = DIR .. "/?.lua;" .. package.path
local real_print, real_random, real_seed = print, math.random, math.randomseed

-- A stand-in for everything LÖVE that only shows or sounds.
local mock
local mock_type = {
	__index = function(t, k)
		if type(k) ~= "string" then return nil end
		if k:match("^get.*[WH]idth$") or k:match("^get.*Height$") or k == "getDPIScale" or k:match("Count$") then return function() return 100 end end
		local new = mock()
		rawset(t, k, new)
		return new
	end,
	__call = function() return mock() end,
}
mock = function() return setmetatable({}, mock_type) end

local function read(path)
	local file = io.open(DIR .. "/" .. path, "rb")
	if not file then return nil end
	local text = file:read("*a")
	file:close()
	return text
end

local now = 0
love = mock()
love.system.getOS = function() return "Windows" end
love.timer.getTime = function() return now end
love.timer.getDelta = function() return 0.02 end
love.timer.getFPS = function() return 60 end
love.graphics.getDimensions = function() return 1920, 1080 end
love.graphics.getWidth = function() return 1920 end
love.graphics.getHeight = function() return 1080 end
love.window.getMode = function() return 1920, 1080, {} end
love.window.getDesktopDimensions = function() return 1920, 1080 end
love.window.getDisplayCount = function() return 1 end
love.window.getFullscreenModes = function() return { { width = 1920, height = 1080 } } end
love.window.toPixels = function(x) return x end
love.mouse.getPosition = function() return 0, 0 end
love.mouse.isDown = function() return false end
love.joystick.getJoysticks = function() return {} end
love.filesystem.getDirectoryItems = function() return {} end
love.filesystem.getInfo = function(path) return (path:match("^resources/") or read(path)) and { type = "file" } or nil end
love.filesystem.read = read
love.filesystem.load = function(path) return loadstring(read(path), path) end
love.data.compress = function(_, _, s) return s end
love.data.decompress = function(_, _, s) return s end
love.thread.getChannel = function() return { push = function() end, pop = function() end, clear = function() end, getCount = function() return 0 end } end
love.thread.newThread = function() return { start = function() end, isRunning = function() return true end } end
print = function() end
arg = {}

require("main")
G.SETTINGS.skip_splash = "Yes"
G.SETTINGS.tutorial_complete = true
G:start_up()
package.path = HERE .. "/game/companion/?.lua;" .. package.path
local dry = require("dry-run")

---------------------------------------------------------------------------------------------------

local function tick(times)
	for _ = 1, times or 1 do
		now = now + 0.19
		G.SETTINGS.GAMESPEED = 100
		love.update(0.19)
	end
end

-- Nothing left that holds up the game. Some events stay for good without blocking anything.
local function quiet()
	for _, event in ipairs(G.E_MANAGER.queues.base) do
		if event.blocking then return false end
	end
	return true
end

local function until_state(state, limit)
	for i = 1, limit or 2000 do
		tick()
		if G.STATE == state and G.STATE_COMPLETE and quiet() then return i end
	end
	error("the game did not get to state " .. tostring(state) .. ", it is in " .. tostring(G.STATE))
end


-- With MESSAGES=<file> the whole companion runs too, and what the page would receive goes to that file.
if os.getenv("MESSAGES") then
	local file = assert(io.open(os.getenv("MESSAGES"), "w"))
	for _, name in ipairs({ "link", "dry-run" }) do package.preload["droiddeck." .. name] = function() return require(name) end end
	local sock = {
		settimeout = function() end, setoption = function() end, connect = function() return 1 end, close = function() end,
		send = function(_, text, from) file:write(text:sub(from or 1)) return #text end,
		receive = function() return nil, "timeout" end,
	}
	local socket = { tcp = function() return sock end, select = function() return {}, { sock } end, gettime = function() return now end }
	require("companion").start({ socket = socket, clock = socket.gettime, token = "token" })
end

-- Everything that can be reached from the globals, one flat copy per table, to see whether a dry run left a mark.
local function snapshot()
	local seen, todo = {}, { _G }
	seen[_G] = false
	while #todo > 0 do
		local t = table.remove(todo)
		local copy = {}
		for k, v in next, t do
			copy[k] = v
			if type(v) == "table" and seen[v] == nil then seen[v] = false todo[#todo + 1] = v end
			if type(k) == "table" and seen[k] == nil then seen[k] = false todo[#todo + 1] = k end
		end
		local meta = getmetatable(t)
		if type(meta) == "table" and seen[meta] == nil then seen[meta] = false todo[#todo + 1] = meta end
		seen[t] = copy
	end
	return seen
end

local function marks(before)
	local out = {}
	for t, was in next, before do
		for k, v in next, was do
			if rawget(t, k) ~= v and v == v then out[#out + 1] = tostring(k) .. ": " .. tostring(v) .. " -> " .. tostring(rawget(t, k)) end
		end
		for k, v in next, t do
			if was[k] == nil then out[#out + 1] = "new " .. tostring(k) .. " = " .. tostring(v) end
		end
	end
	return out
end

-- Our own dice for what is on the table, apart from the game's.
real_seed(SEED)
local dice_state = SEED * 7919 + FIRST * 104729 + 17
local function dice(n)
	dice_state = (dice_state * 16807) % 2147483647
	return dice_state % n + 1
end
local function one_in(n) return dice(n) == 1 end

local JOKERS, BOSSES, DECKS, ENHANCED, PLANETS = {}, {}, {}, {}, {}
for key, center in pairs(G.P_CENTERS) do
	if center.set == "Joker" then JOKERS[#JOKERS + 1] = key end
	if center.set == "Back" and center.name ~= "Challenge Deck" then DECKS[#DECKS + 1] = key end
	if center.set == "Enhanced" then ENHANCED[#ENHANCED + 1] = key end
	if center.set == "Planet" then PLANETS[#PLANETS + 1] = key end
	center.unlocked, center.discovered, center.alerted = true, true, true
end
for key in pairs(G.P_BLINDS) do BOSSES[#BOSSES + 1] = key end
for _, l in ipairs({ JOKERS, BOSSES, DECKS, ENHANCED, PLANETS }) do table.sort(l) end
G.SETTINGS.tutorial_complete = true
G.SETTINGS.tutorial_progress = nil
G.SETTINGS.SOUND = { volume = 0, music_volume = 0, game_sounds_volume = 0 }

local EDITIONS = { "foil", "holo", "polychrome" }
local SEALS = { "Red", "Gold", "Blue", "Purple" }

G.SETTINGS.paused = false
for _ = 1, 50 do tick() end

-- Jokers and blinds that lean on each other, on every third table.
local COMBOS = {
	{ "bl_ox", "j_bull", "j_bootstraps", "j_vagabond" },
	{ "bl_ox", "j_matador", "j_bull" },
	{ "bl_tooth", "j_bull", "j_bootstraps" },
	{ "bl_tooth", "j_matador", "j_bull" },
	{ "bl_arm", "j_matador", "j_space" },
	{ "bl_flint", "j_matador", "j_blueprint", "j_bull" },
	{ "bl_eye", "j_matador", "j_supernova", "j_card_sharp" },
	{ "bl_mouth", "j_matador", "j_obelisk" },
	{ "bl_psychic", "j_matador", "j_half" },
	{ "bl_small", "j_midas_mask", "j_vampire", "j_pareidolia", "j_ticket", "j_photograph" },
	{ "bl_small", "j_dna", "j_hologram", "j_baron", "j_blueprint" },
	{ "bl_small", "j_brainstorm", "j_blueprint", "j_hack", "j_hiker" },
	{ "bl_small", "j_ticket", "j_bull", "j_business", "j_bootstraps", "j_pareidolia" },
	{ "bl_small", "j_rough_gem", "j_bull", "j_smeared", "j_bloodstone", "j_oops" },
	{ "bl_small", "j_mime", "j_baron", "j_raised_fist", "j_shoot_the_moon", "j_blackboard" },
	{ "bl_small", "j_splash", "j_vampire", "j_glass", "j_lucky_cat", "j_dusk" },
	{ "bl_small", "j_caino", "j_vampire", "j_pareidolia", "j_sixth_sense" },
	{ "bl_small", "j_misprint", "j_space", "j_acrobat", "j_burglar", "j_loyalty_card" },
	{ "bl_plant", "j_pareidolia", "j_scary_face", "j_photograph", "j_triboulet" },
	{ "bl_pillar", "j_ride_the_bus", "j_runner", "j_square", "j_ice_cream" },
	{ "bl_final_heart", "j_joker", "j_cavendish", "j_baseball", "j_abstract" },
	{ "bl_small", "j_blue_joker", "j_cloud_9", "j_greedy_joker", "j_mail", "j_reserved_parking", "j_smiley", "j_yorick" },
	{ "bl_final_leaf", "j_stencil", "j_swashbuckler", "j_idol", "j_seeing_double" },
}

local function table_of(index)
	local combo = index % 3 == 0 and COMBOS[(index / 3 - 1) % #COMBOS + 1]
	local about = { jokers = {} }
	local back = one_in(3) and "b_plasma" or DECKS[dice(#DECKS)]
	G.GAME.viewed_back = Back(G.P_CENTERS[back])
	G:delete_run()
	G:start_run({ stake = 1, seed = "T" .. SEED .. "N" .. index })
	about.back = back
	until_state(G.STATES.BLIND_SELECT)
	local game = G.GAME
	if one_in(4) then game.used_vouchers.v_observatory = true end
	if one_in(6) then game.probabilities.normal = 2 end

	for _, card in ipairs(G.playing_cards) do
		if one_in(4) then card:set_ability(G.P_CENTERS[ENHANCED[dice(#ENHANCED)]], nil, true) end
		if one_in(6) then card:set_seal(SEALS[dice(4)], true, true) end
		if one_in(8) then card:set_edition({ [EDITIONS[dice(3)]] = true }, true, true) end
	end
	for i = 1, combo and #combo - 1 or dice(6) - 1 do
		local key = combo and combo[i + 1] or i == 1 and JOKERS[(index + SEED) % #JOKERS + 1] or JOKERS[dice(#JOKERS)]
		local card = create_card("Joker", G.jokers, nil, nil, true, nil, key)
		if one_in(4) then card:set_edition({ [EDITIONS[dice(3)]] = true }, true, true) end
		card:add_to_deck()
		G.jokers:emplace(card)
		about.jokers[#about.jokers + 1] = card.ability.name .. (card.edition and "*" or "")
	end
	if index <= #JOKERS and #G.jokers.cards == 0 then
		local card = create_card("Joker", G.jokers, nil, nil, true, nil, JOKERS[(index + SEED) % #JOKERS + 1])
		card:add_to_deck()
		G.jokers:emplace(card)
		about.jokers[1] = card.ability.name
	end
	if one_in(3) then
		local card = create_card("Planet", G.consumeables, nil, nil, true, nil, PLANETS[dice(#PLANETS)])
		card:add_to_deck()
		G.consumeables:emplace(card)
	end
	for _, name in ipairs(G.handlist) do
		local n = dice(5) - 1
		if n > 0 then level_up_hand(nil, name, true, n) end
	end
	tick(5)

	about.blind = combo and combo[1] or one_in(3) and "bl_small" or BOSSES[dice(#BOSSES)]
	game.round_resets.blind = G.P_BLINDS[about.blind]
	game.current_round.most_played_poker_hand = one_in(2) and "Pair" or "High Card"
	G.blind_select:remove()
	G.blind_prompt_box:remove()
	G.blind_select = nil
	new_round()
	until_state(G.STATES.SELECTING_HAND)
	game.dollars = dice(40) - 1
	if one_in(3) then ease_hands_played(1 - game.current_round.hands_left, true) end
	game.blind.chips = 1e300
	tick(5)
	-- Sold Luchador after the boss did its thing.
	if game.blind.boss and one_in(5) then
		game.blind.triggered = true
		game.blind:disable()
		game.blind.chips = 1e300
		tick(20)
	end
	return about
end

local function choose()
	local cards, chosen = G.hand.cards, {}
	-- DNA only copies a card that is played alone, in the first hand.
	if G.GAME.current_round.hands_played == 0 and next(find_joker("DNA")) then
		for _, card in ipairs(cards) do if card.ability.forced_selection then return { card } end end
		return { cards[dice(#cards)] }
	end
	local by = one_in(2) and "suit" or "id"
	local first = cards[dice(#cards)]
	for _, card in ipairs(cards) do
		if #chosen < 5 and (card.ability.forced_selection or card == first or card.base[by] == first.base[by] or one_in(5)) then chosen[#chosen + 1] = card end
	end
	return chosen
end

local function close(a, b) return a == b or a ~= a and b ~= b or math.abs(a - b) <= 1 + math.abs(b) * 1e-9 end

local tally = { tables = 0, right = 0, wrong = 0, marked = 0, broken = 0, skipped = 0, money = 0, chance = 0 }
local compared = {} -- which jokers and blinds were on the table
local slow, spent = 0, 0

local function compare(index)
	local about = table_of(index)
	local rolls = ({ "lost", "won", "free" })[dice(3)]
	-- Hands are played until the round has none left, so that what builds up over hands is seen too.
	for turn = 1, 3 do
		if G.STATE ~= G.STATES.SELECTING_HAND or #G.hand.cards == 0 then return end
		local cards, hidden = choose(), false
		for _, card in ipairs(G.hand.cards) do hidden = hidden or card.facing == "back" end
		for _, card in ipairs(G.jokers.cards) do hidden = hidden or card.facing == "back" end
		for _, card in ipairs(cards) do if not card.highlighted then G.hand:add_to_highlighted(card, true) end end
		tick(4)
		local before = snapshot()
		local from = os.clock()
		local lost, wrong = dry.once(cards, false)
		local won, wrong_too = dry.once(cards, true)
		local took = (os.clock() - from) * 1000
		slow, spent = math.max(slow, took), spent + took
		local left = marks(before)
		before = nil
		tally.tables = tally.tables + 1
		if not lost.rolled and (lost.score ~= won.score or lost.dollars ~= won.dollars) then error("luck without a roll: " .. index) end
		if lost.score ~= won.score then tally.chance = tally.chance + 1 end
		local names = string.format("%d.%d %s %s [%s] %d cards, rolls %s", index, turn, about.back, about.blind, table.concat(about.jokers, ", "), #cards, rolls)
		if #left > 0 then
			tally.marked = tally.marked + 1
			real_print("LEFT A MARK " .. names .. "\n   " .. table.concat(left, "\n   ", 1, math.min(#left, 6)))
		end
		if not lost or not won then
			tally.broken = tally.broken + 1
			real_print("BROKEN " .. names .. "\n   " .. tostring(wrong or wrong_too))
			return
		end

		local chips, dollars = G.GAME.chips, G.GAME.dollars
		local real = pseudorandom
		if rolls ~= "free" then
			function pseudorandom(_, low, high)
				if low and high then return rolls == "won" and high or low end
				return rolls == "won" and 0 or 0.9999999
			end
		end
		G.FUNCS.play_cards_from_highlighted()
		local done, after_count = false, nil
		local draw = G.FUNCS.draw_from_play_to_discard
		G.FUNCS.draw_from_play_to_discard = function(...) after_count = true return draw(...) end
		for _ = 1, 6000 do
			tick()
			if after_count and G.STATE ~= G.STATES.HAND_PLAYED then done = true break end
		end
		G.FUNCS.draw_from_play_to_discard = draw
		pseudorandom = real
		if not done then error("the hand was never finished: " .. names) end
		local got, paid = G.GAME.chips - chips, G.GAME.dollars - dollars

		if lost.hook or lost.unseen or hidden then
			tally.skipped = tally.skipped + 1
		else
			local low, high = math.min(lost.score, won.score), math.max(lost.score, won.score)
			local ok
			if rolls == "free" then ok = (got >= low or close(got, low)) and (got <= high or close(got, high))
			else ok = close(got, rolls == "won" and won.score or lost.score) end
			tally[ok and "right" or "wrong"] = tally[ok and "right" or "wrong"] + 1
			for _, card in ipairs(G.jokers.cards) do compared[card.config.center.key] = true end
			compared[about.blind] = true
			if not ok then real_print(string.format("WRONG %s\n   the game %.14g, we said %.14g to %.14g (%s)", names, got, lost.score, won.score, lost.hand)) end
			if rolls ~= "free" and paid ~= (rolls == "won" and won or lost).dollars then
				tally.money = tally.money + 1
				real_print(string.format("MONEY %s\n   the game %d, we said %d", names, paid, (rolls == "won" and won or lost).dollars))
			end
		end
		for _ = 1, 3000 do
			if G.STATE == G.STATES.SELECTING_HAND and G.STATE_COMPLETE and quiet() or G.STATE == G.STATES.GAME_OVER then break end
			tick()
		end
		G.GAME.blind.chips = 1e300
	end
end

local last_done = FIRST - 1
for i = FIRST, LAST do
	if os.clock() > SECONDS then break end
	last_done = i
	local ok, err = xpcall(function() compare(i) end, debug.traceback)
	if not ok then
		tally.broken = tally.broken + 1
		real_print("HARNESS " .. i .. ": " .. tostring(err):sub(1, 900))
		if tally.broken > 8 then break end
	end
end
real_print(string.format("tables %d to %d, %d hands: %d right, %d wrong, %d money wrong, %d left a mark, %d broke, %d not compared (face down or The Hook). In %d chance changed the score. Dry runs: %.2f ms on average, %.2f ms at most",
	FIRST, last_done, tally.tables, tally.right, tally.wrong, tally.money, tally.marked, tally.broken, tally.skipped, tally.chance, spent / math.max(1, tally.tables), slow))
local keys = {}
for key in pairs(compared) do keys[#keys + 1] = key end
if os.getenv("SEEN") then real_print("seen " .. table.concat(keys, " ")) end
os.exit(tally.wrong + tally.money + tally.marked + tally.broken == 0 and 0 or 1)
