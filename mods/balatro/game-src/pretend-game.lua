-- A pretend Balatro, written by us, to run the real mod on a computer without the game.
-- It has just the tables and functions the mod touches, with the game's own names, and a scoring of our own with a few cards
-- that change themselves, earn money, roll dice or add cards. No game code is in here.
--   luajit game-src/pretend-game.lua list             names of the fixtures
--   luajit game-src/pretend-game.lua fixture <name>   prints what the page would receive
--   luajit game-src/pretend-game.lua selftest         checks the awkward cases

local HERE = arg[0]:match("^(.*)/[^/]+$") or "."
package.path = HERE .. "/../game/companion/?.lua;" .. package.path
for _, name in ipairs({ "dry-run", "link", "companion" }) do
	package.preload["droiddeck." .. name] = function() return dofile(HERE .. "/../game/companion/" .. name .. ".lua") end
end
local real_print = print
print = function() end
io.open = function() end -- no log file here

---------------------------------------------------------------------------------------------------
-- The game

local HANDS = {
	{ "Straight Flush", 100, 8 }, { "Four of a Kind", 60, 7 }, { "Full House", 40, 4 }, { "Flush", 35, 4 }, { "Straight", 30, 4 },
	{ "Three of a Kind", 30, 3 }, { "Two Pair", 20, 2 }, { "Pair", 10, 2 }, { "High Card", 5, 1 },
}
local JOKERS = {
	j_joker = "Joker", j_green_joker = "Green Joker", j_dna = "DNA", j_misprint = "Misprint", j_bull = "Bull", j_baron = "Baron", j_photograph = "Photograph",
}
local side_effects -- counts what a dry run must never do

Card = {}
Card.__index = Card
function Card:juice_up() side_effects = side_effects + 1 end
function Card:set_sprites() side_effects = side_effects + 1 end
function Card:add_to_deck() side_effects = side_effects + 1 end
CardArea = {}
CardArea.__index = CardArea
function CardArea:emplace(card)
	side_effects = side_effects + 1
	self.cards[#self.cards + 1] = card
	card.area = self
end
local function area(cards)
	local a = setmetatable({ cards = {}, highlighted = {}, config = {} }, CardArea)
	for i, card in ipairs(cards or {}) do a.cards[i], card.area = card, a end
	return a
end

local RANK = { ["2"] = 2, ["3"] = 3, ["4"] = 4, ["5"] = 5, ["6"] = 6, ["7"] = 7, ["8"] = 8, ["9"] = 9, T = 10, J = 11, Q = 12, K = 13, A = 14 }
local SUIT = { S = "Spades", H = "Hearts", C = "Clubs", D = "Diamonds" }
local function base_card(code, effect)
	local rank = RANK[code:sub(1, 1)]
	return setmetatable({
		base = { id = rank, suit = SUIT[code:sub(2, 2)], nominal = rank == 14 and 11 or math.min(rank, 10), times_played = 0 },
		ability = { set = "Default", effect = effect or "Base", name = effect or "Default Base", perma_bonus = 0 },
		config = { center = { key = "c_base" } }, T = { x = 0 }, states = { visible = true }, facing = "front",
	}, Card)
end
local function joker(key, extra)
	local ability = { set = "Joker", name = JOKERS[key], mult = 0 }
	for k, v in pairs(extra or {}) do ability[k] = v end
	return setmetatable({ ability = ability, config = { center = { key = key } }, T = { x = 0 }, facing = "front" }, Card)
end

function copy_card() side_effects = side_effects + 1 error("a real copy of a card in a dry run") end
function pseudoseed() side_effects = side_effects + 1 return 0.3 end
function pseudorandom(_, low, high) side_effects = side_effects + 1 return low and math.random(low, high) or 0.3 end
function play_sound() side_effects = side_effects + 1 end
function ease_dollars(n) side_effects = side_effects + 1 G.GAME.dollars = G.GAME.dollars + n end
function card_eval_status_text(card)
	play_sound("chips1")
	card:juice_up()
	G.E_MANAGER:add_event({})
end
function localize(what, where)
	if where then return what end
	if what.set == "Joker" then return JOKERS[what.key] end
	if what.set == "Blind" then return G.BLIND_NAMES[what.key] end
end

local function poker_hand(cards)
	local count, suits, best, pairs_ = {}, {}, 1, 0
	for _, c in ipairs(cards) do
		count[c.base.id] = (count[c.base.id] or 0) + 1
		suits[c.base.suit] = (suits[c.base.suit] or 0) + 1
	end
	local name, flush = "High Card", false
	for _, n in pairs(count) do best = math.max(best, n) if n == 2 then pairs_ = pairs_ + 1 end end
	for _, n in pairs(suits) do flush = flush or n == 5 end
	if best == 4 then name = "Four of a Kind" elseif flush then name = "Flush" elseif best == 3 then name = pairs_ > 0 and "Full House" or "Three of a Kind"
	elseif pairs_ == 2 then name = "Two Pair" elseif pairs_ == 1 then name = "Pair" end
	local scoring, top = {}, 0
	for _, c in ipairs(cards) do top = math.max(top, c.base.id) end
	for _, c in ipairs(cards) do
		if name == "Flush" or count[c.base.id] > 1 or (name == "High Card" and c.base.id == top) then scoring[#scoring + 1] = c end
	end
	return name, scoring
end

-- Our own count. It writes to the same places as the game: cards, jokers, the hand's record, G.play, G.GAME, and two globals.
local function evaluate_play()
	local name, scoring = poker_hand(G.play.cards)
	local record = G.GAME.hands[name]
	record.played = record.played + 1
	table.sort(scoring, function(a, b) return a.T.x < b.T.x end)
	if G.GAME.blind:debuff_hand(G.play.cards) then
		hand_chips, mult = 0, 0
		return
	end
	mult, hand_chips = G.GAME.blind:modify_hand(G.play.cards, {}, name, record.mult, record.chips)
	for _, j in ipairs(G.jokers.cards) do
		if j.ability.name == "Green Joker" then
			j.ability.mult = j.ability.mult + 1
			card_eval_status_text(j, "extra", nil, nil, nil, { message = "+1 Mult" })
		elseif j.ability.name == "DNA" and G.GAME.current_round.hands_played == 0 and #G.play.cards == 1 then
			local copy = copy_card(G.play.cards[1])
			copy.states.visible = nil
			copy:add_to_deck()
			G.hand:emplace(copy)
			card_eval_status_text(j, "jokers", nil, nil, nil, { message = "Copied!" })
		end
	end
	local first_face = true
	for _, c in ipairs(scoring) do
		if c.debuff then
			card_eval_status_text(c, "debuff")
		else
			hand_chips = hand_chips + c.base.nominal
			card_eval_status_text(c, "chips", c.base.nominal)
			if c.ability.effect == "Lucky Card" then
				if pseudorandom("lucky_mult") < 1 / 5 then mult = mult + 20 card_eval_status_text(c, "mult", 20) end
				if pseudorandom("lucky_money") < 1 / 15 then ease_dollars(20) card_eval_status_text(c, "dollars", 20) end
			end
			for _, j in ipairs(G.jokers.cards) do
				if j.ability.name == "Photograph" and first_face and c.base.id >= 11 and c.base.id <= 13 then
					first_face, mult = false, mult * 2
					card_eval_status_text(j, "extra", nil, nil, nil, { message = "X2 Mult", Xmult_mod = 2 })
				end
			end
		end
	end
	for _, c in ipairs(G.hand.cards) do
		for _, j in ipairs(G.jokers.cards) do
			if j.ability.name == "Baron" and c.base.id == 13 and not c.debuff then mult = mult * 1.5 card_eval_status_text(c, "h_x_mult", 1.5) end
		end
	end
	for _, j in ipairs(G.jokers.cards) do
		local more = ({ Joker = 4, ["Green Joker"] = j.ability.mult })[j.ability.name]
		if j.ability.name == "Misprint" then more = pseudorandom("misprint", 0, 23) end
		if more then mult = mult + more card_eval_status_text(j, "jokers", nil, nil, nil, { message = "+" .. more .. " Mult", mult_mod = more }) end
		if j.ability.name == "Bull" and G.GAME.dollars > 0 then
			hand_chips = hand_chips + 2 * G.GAME.dollars
			card_eval_status_text(j, "jokers", nil, nil, nil, { message = "+" .. 2 * G.GAME.dollars, chip_mod = 2 * G.GAME.dollars })
		end
	end
	if G.break_things then error("the count broke") end
	G.E_MANAGER:add_event({})
end

local function new_game()
	side_effects = 0
	G = {
		VERSION = "1.0.1o-FULL", STAGES = { MAIN_MENU = 1, RUN = 2 },
		STATES = { SELECTING_HAND = 1, HAND_PLAYED = 2, DRAW_TO_HAND = 3, SHOP = 5, BLIND_SELECT = 7, ROUND_EVAL = 8, NEW_ROUND = 19 },
		STAGE = 1, STATE = 11, handlist = {}, BLIND_NAMES = { bl_small = "Small Blind", bl_big = "Big Blind", bl_hook = "The Hook", bl_psychic = "The Psychic", bl_tooth = "The Tooth", bl_flint = "The Flint" },
		E_MANAGER = setmetatable({}, { __index = { add_event = function() side_effects = side_effects + 1 end } }),
		FUNCS = { evaluate_play = evaluate_play, get_poker_hand_info = function(cards) local name = poker_hand(cards) return name, name end },
	}
end

-- A run: `held` are the cards in hand, those with a star are selected.
local function run(o)
	new_game()
	G.STAGE, G.STATE = 2, 1
	local hands = {}
	for i, h in ipairs(HANDS) do
		G.handlist[i] = h[1]
		local level = (o.levels or {})[h[1]] or 1
		hands[h[1]] = { visible = true, level = level, chips = h[2] + 15 * (level - 1), mult = h[3] + 2 * (level - 1), played = (o.played or {})[h[1]] or 0 }
	end
	G.GAME = {
		chips = o.have or 0, dollars = o.money or 4, round = o.round or 1, round_resets = { ante = o.ante or 1 }, hands = hands,
		current_round = { hands_left = o.hands or 4, discards_left = o.discards or 3, hands_played = 0 },
		blind = {
			name = o.blind and G.BLIND_NAMES[o.blind] or "Small Blind", chips = o.need or 300, boss = o.rule and {} or nil, loc_debuff_text = o.rule or "",
			config = { blind = { key = o.blind or "bl_small" } }, disabled = false,
			debuff_hand = function(self, cards) return self.name == "The Psychic" and #cards < 5 end,
			modify_hand = function(self, _, _, _, m, chips)
				if self.name ~= "The Flint" then return m, chips, false end
				return math.floor(m * 0.5 + 0.5), math.floor(chips * 0.5 + 0.5), true
			end,
		},
	}
	local held, all = {}, {}
	for code in (o.held or "AS KS*KH*9D 7C 5D 4H 2S"):gsub("%*", "* "):gmatch("%S+") do
		local card = base_card(code, (o.effects or {})[code:sub(1, 2)])
		if code:find("*", 1, true) then card.starred = true end
		if (o.down or ""):find(code:sub(1, 2), 1, true) then card.facing, card.ability.wheel_flipped = "back", true end
		if (o.off or ""):find(code:sub(1, 2), 1, true) then card.debuff = true end
		card.T.x, held[#held + 1], all[code:sub(1, 2)] = #held, card, true
	end
	G.hand, G.play, G.discard, G.consumeables = area(held), area(), area(), area()
	for _, card in ipairs(held) do if card.starred then G.hand.highlighted[#G.hand.highlighted + 1] = card card.starred = nil end end
	G.jokers = area(o.jokers)
	local rest, gone = {}, 0
	G.playing_cards = {}
	for _, card in ipairs(held) do G.playing_cards[#G.playing_cards + 1] = card end
	for _, suit in ipairs({ "S", "H", "C", "D" }) do
		for _, rank in ipairs({ "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A" }) do
			if not all[rank .. suit] then
				local card = base_card(rank .. suit)
				G.playing_cards[#G.playing_cards + 1] = card
				gone = gone + 1
				if gone % 5 ~= 0 then rest[#rest + 1] = card end
			end
		end
	end
	G.deck = area(rest)
end

---------------------------------------------------------------------------------------------------
-- A pretend network that keeps what it is sent. `room`: bytes it takes at a time.

local time = 1000
local function clock() return time end
local function network(room)
	local net = { got = "", open = true }
	local sock = {
		settimeout = function() end, setoption = function() end, connect = function() return net.open and 1 or nil end,
		getpeername = function() return net.open and "127.0.0.1" or nil end, close = function() end,
		receive = function() return nil, net.open and "timeout" or "closed", "" end,
		send = function(_, text, from)
			if not net.open then return nil, "closed", from - 1 end
			local to = math.min(#text, from - 1 + (room or #text))
			net.got = net.got .. text:sub(from, to)
			if to == #text then return to end
			return nil, "timeout", to
		end,
	}
	net.socket = { tcp = function() return sock end, select = function() return {}, { sock } end, gettime = clock }
	return net
end

local function frames(n)
	for _ = 1, n do
		time = time + 1 / 60
		love.update(1 / 60)
	end
end
local function start(net)
	love = { update = function() end }
	package.loaded["droiddeck.companion"] = nil
	require("droiddeck.companion").start({ socket = net.socket, clock = clock, token = "secret" })
end

local SCENES = {
	["pair"] = { jokers = { joker("j_joker"), joker("j_green_joker", { mult = 5 }) }, played = { Pair = 3 }, have = 120 },
	["nothing-selected"] = { held = "AS KS KH 9D 7C 5D 4H 2S", jokers = {} },
	["flush-beats"] = {
		held = "AH*KH*JH*8H*3H*KS KD 4C", blind = "bl_big", need = 9000, have = 2150, ante = 3, round = 8, money = 23, hands = 2, discards = 0,
		jokers = { joker("j_photograph"), joker("j_baron"), joker("j_bull"), joker("j_joker") }, levels = { Flush = 4, Pair = 2 }, played = { Flush = 11, Pair = 4, ["High Card"] = 2 },
	},
	["luck"] = { held = "QH*QS*9D 7C 5D 4H 2S 3C", effects = { QH = "Lucky Card" }, jokers = { joker("j_misprint"), joker("j_joker") }, need = 450, have = 100, money = -4 },
	["face-down"] = { down = "KH", jokers = { joker("j_joker") } },
	["held-face-down"] = { down = "9D 7C", jokers = { joker("j_baron") } },
	["psychic"] = { blind = "bl_psychic", rule = "Must play 5 cards", need = 600, ante = 2, jokers = { joker("j_joker") } },
	["hook"] = { blind = "bl_hook", rule = "Discards 2 random cards per hand played", held = "AS*AD*KH KC 7C 5D 4H 2S", jokers = { joker("j_baron") }, off = "AD", need = 600 },
	["flint"] = { blind = "bl_flint", rule = "Base Chips and Mult are halved", held = "AH*KH*JH*8H*3H*KS KD 4C", need = 600, jokers = { joker("j_joker") } },
	["luck-and-money"] = {
		blind = "bl_tooth", rule = "Lose $1 per card played", held = "AH*KH*JH*8H*3H*KS KD 4C", effects = { AH = "Lucky Card" }, need = 9000, have = 2150, money = 23,
		jokers = { joker("j_photograph"), joker("j_baron"), joker("j_joker") }, levels = { Flush = 4 },
	},
	["endless"] = { jokers = { joker("j_green_joker", { mult = 1e308 }) }, need = 3e30, ante = 16, round = 48, money = 214 },
	["huge"] = { jokers = { joker("j_green_joker", { mult = 4.2e12 }) }, need = 1.1e15, have = 3e14, ante = 14, round = 41, levels = { Pair = 38 }, money = 214 },
}

local function table_of(value, seen)
	if type(value) ~= "table" then return tostring(value) end
	seen = seen or {}
	if seen[value] then return seen[value] end
	seen.n = (seen.n or 0) + 1
	seen[value] = "#" .. seen.n
	local keys, out = {}, {}
	for k in pairs(value) do keys[#keys + 1] = k end
	table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
	for i, k in ipairs(keys) do out[i] = tostring(k) .. "=" .. table_of(value[k], seen) end
	return seen[value] .. "{" .. table.concat(out, ",") .. "}"
end
local function everything()
	return table_of({ G, Card, CardArea, hand_chips, mult, card_eval_status_text, pseudorandom, pseudoseed, ease_dollars, copy_card, play_sound })
end

local function record(name)
	run(SCENES[name])
	local net = network()
	start(net)
	frames(40)
	return (net.got:gsub("^secret\n", ""):gsub('"session":"%d+"', '"session":"1"'):gsub('[^\n]*"t":"beat"[^\n]*\n', ""))
end

-- Presses Play and lets the hand be counted. `during` runs while it is.
local function play_for_real(during)
	local rest = {}
	G.play.cards = G.hand.highlighted
	for _, card in ipairs(G.hand.cards) do
		local chosen = false
		for _, c in ipairs(G.play.cards) do chosen = chosen or c == card end
		if not chosen then rest[#rest + 1] = card end
	end
	G.hand.cards, G.hand.highlighted, G.STATE = rest, {}, 2
	G.GAME.current_round.hands_left = G.GAME.current_round.hands_left - 1
	frames(20)
	if during then during() end
	G.FUNCS.evaluate_play()
	G.GAME.chips = G.GAME.chips + math.floor(hand_chips * mult)
	G.play.cards, G.STATE = {}, 3
	frames(20)
end

local function selftest()
	-- A dry run leaves nothing behind, in every scene, and nothing sounds or moves.
	for name, scene in pairs(SCENES) do
		run(scene)
		local before = everything()
		local net = network()
		start(net)
		frames(40)
		assert(everything() == before, name .. ": the game is not as it was")
		assert(side_effects == 0, name .. ": " .. side_effects .. " side effects")
	end
	-- Also when the count breaks half way. The next hand is tried again, and after three the calculator is off.
	run(SCENES.pair)
	G.break_things = true
	local before, net = everything(), network()
	start(net)
	frames(40)
	assert(everything() == before, "a broken count left something behind")
	assert(net.got:find('"why":"failed"', 1, true), "no word about the broken count")
	for i = 3, 5 do G.hand.highlighted[1] = G.hand.cards[i] frames(40) end
	assert(net.got:find('"score":false', 1, true), "the calculator did not turn off")
	-- What was said comes true when the hand is played for real.
	for name, lucky in pairs({ pair = true, ["flush-beats"] = true, luck = true }) do
		run(SCENES[name])
		net = network()
		start(net)
		frames(40)
		play_for_real()
		assert(net.got:find('"last":{"right":true', 1, true), name .. ": the played hand was not what we said")
	end
	-- Whoever plays right after a tap plays other cards than we counted: nothing was promised about those.
	run(SCENES.pair)
	net = network()
	start(net)
	frames(40)
	net.got = ""
	G.hand.highlighted[3] = G.hand.cards[1]
	frames(3)
	play_for_real(function() assert(net.got:find('"cards":[]', 1, true), "the page still shows the score of other cards") end)
	assert(net.got:find('"last":{"score"', 1, true) and not net.got:find('"right"', 1, true), "a promise about other cards")
	-- Nor after the connection was gone for a while.
	run(SCENES.pair)
	net = network()
	start(net)
	frames(40)
	play_for_real(function()
		net.open = false
		frames(10)
		G.GAME.chips = G.GAME.chips + 1000
		net.open, net.got = true, ""
		frames(300)
	end)
	assert(net.got:find('"t":"table"', 1, true) and not net.got:find('"last"', 1, true), "a hand we did not see was judged")
	-- Rising chips are a message twice a second, not at every look.
	run(SCENES.pair)
	net = network()
	start(net)
	frames(40)
	play_for_real(function()
		net.got = ""
		for _ = 1, 120 do
			G.GAME.chips = G.GAME.chips + 1
			frames(1)
		end
		local _, sent = net.got:gsub('"t":"table"', "")
		assert(sent >= 3 and sent <= 5, sent .. " messages about the table in 2 seconds")
	end)
	-- DNA's copy counts while it is held, and is gone afterwards. The card it came from can still be seen.
	run({ held = "KS*AS 2D 3C", jokers = { joker("j_dna"), joker("j_baron") } })
	before = everything()
	assert(require("droiddeck.dry-run").once({ G.hand.cards[1] }, false))
	assert(everything() == before, "DNA left something behind")
	local result = assert(require("droiddeck.dry-run").once({ G.hand.cards[1] }, false))
	assert(result.mult == 1.5 and #G.hand.cards == 4, "DNA's copy: " .. result.mult)
	-- The Tooth takes its money before Bull counts it.
	run({ blind = "bl_tooth", rule = "Lose $1 per card played", money = 10, jokers = { joker("j_bull") } })
	result = assert(require("droiddeck.dry-run").once(G.hand.highlighted, false))
	assert(result.chips == 10 + 20 + 16 and result.dollars == -2, "The Tooth: " .. result.chips)
	-- A slow reader gets whole lines, and a lost connection comes back with everything.
	run(SCENES["flush-beats"])
	net = network(7)
	start(net)
	frames(900)
	assert(net.got:find('"t":"deck"', 1, true), "a slow reader got no deck")
	net.open = false
	frames(10)
	net.open, net.got = true, ""
	frames(1800)
	assert(net.got:find("^secret\n{\"t\":\"hello\""), "no hello after a new connection")
	-- A game without what we need says so.
	run(SCENES.pair)
	G.FUNCS.evaluate_play = nil
	net = network()
	start(net)
	frames(20)
	assert(net.got:find('"stage":"unsupported"', 1, true), "an unknown game was not noticed")
end

SCENES["menu"] = { menu = true }
local scene_run = run
run = function(o)
	if o.menu then return new_game() end
	return scene_run(o)
end

local what, name = arg[1], arg[2]
if what == "list" then
	local names = {}
	for n in pairs(SCENES) do names[#names + 1] = n end
	table.sort(names)
	real_print(table.concat(names, "\n"))
elseif what == "fixture" then
	io.write(record(name))
elseif what == "selftest" then
	selftest()
	real_print("ok")
end
