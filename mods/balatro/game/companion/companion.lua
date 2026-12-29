-- Reads the table ten times a second and sends what changed to DroidDeck on this device. Every message is in src/protocol.ts.
-- It only looks. The score of the selected cards comes from dry-run.lua.

local VERSION = "0.1.0"
local PORT = 27487
local TOPICS = { "hello", "status", "table", "score", "hands", "deck" }
local EVERY = 0.1 -- seconds between two looks
local COUNTING = 0.5 -- seconds between two messages about the table while the game adds up the chips
local MAX_STEPS = 80
local LOG_FILE = "droiddeck-companion.log" -- in the game's folder

local M = {}

local link_part, dry = require("droiddeck.link"), require("droiddeck.dry-run")
local list = link_part.list
local floor = math.floor

---------------------------------------------------------------------------------------------------
-- Log: new at every start, never more than 300 lines

local lines = 0
local function log(text)
	if lines >= 300 then return end
	lines = lines + 1
	print("[droiddeck-companion] " .. text)
	pcall(function()
		local file = io.open(LOG_FILE, lines == 1 and "w" or "a")
		if not file then return end
		file:write(os.date("%H:%M:%S "), text, "\n")
		file:close()
	end)
end

---------------------------------------------------------------------------------------------------
-- Names, in the player's language

local function clean(text)
	text = type(text) == "string" and text:match("^%s*(.-)%s*$")
	return text and text ~= "" and text ~= "ERROR" and text or nil
end

local function name_of(set, key)
	local ok, name = pcall(localize, { type = "name_text", set = set, key = key })
	return ok and clean(name) or nil
end

local function hand_name(key)
	local ok, name = pcall(localize, key, "poker_hands")
	return ok and clean(name) or key
end

local SUITS = { Spades = "S", Hearts = "H", Clubs = "C", Diamonds = "D" }
local SUIT_ORDER = { "Spades", "Hearts", "Clubs", "Diamonds" }

local function is_stone(card) return card.ability and card.ability.effect == "Stone Card" end

-- A playing card as rank 2 to 14 and suit S, H, C or D. A stone card has neither.
local function face(card)
	if is_stone(card) then return { stone = true } end
	return { rank = card.base.id, suit = SUITS[card.base.suit] }
end

local function whole(x) return type(x) == "number" and floor(x) or nil end

---------------------------------------------------------------------------------------------------
-- What each message holds

local function in_run() return G.STAGE == G.STAGES.RUN and G.GAME and G.GAME.round_resets and G.jokers and G.hand and true or false end

local PLACES = {
	SELECTING_HAND = "hand", DRAW_TO_HAND = "hand", HAND_PLAYED = "scoring", SHOP = "shop", BLIND_SELECT = "blinds", ROUND_EVAL = "won",
	NEW_ROUND = "won", GAME_OVER = "over", TAROT_PACK = "pack", PLANET_PACK = "pack", SPECTRAL_PACK = "pack", STANDARD_PACK = "pack", BUFFOON_PACK = "pack",
}
local function place()
	for name, where in pairs(PLACES) do
		if G.STATES[name] and G.STATE == G.STATES[name] then return where end
	end
	return "other"
end

local last_hand -- what the last hand really scored, next to what we said

local function read_table()
	if not in_run() then return { active = false } end
	local game = G.GAME
	local round, blind = game.current_round, game.blind
	local where = place()
	local out = {
		active = true, place = where, have = whole(game.chips), money = whole(game.dollars), ante = whole(game.round_resets.ante),
		round = whole(game.round), hands = whole(round.hands_left), discards = whole(round.discards_left), last = last_hand,
	}
	if (where == "hand" or where == "scoring") and blind and blind.config and blind.config.blind and blind.config.blind.key then
		out.blind = name_of("Blind", blind.config.blind.key) or clean(blind.name)
		out.need = blind.chips
		if blind.boss and not blind.disabled then out.rule = clean(blind.loc_debuff_text) end
	end
	return out
end

local function read_hands()
	if not in_run() then return { list = list() } end
	local out = list()
	for _, key in ipairs(G.handlist or {}) do
		local hand = G.GAME.hands[key]
		if hand and hand.visible then
			out[#out + 1] = { key = key, name = hand_name(key), level = whole(hand.level), chips = hand.chips, mult = hand.mult, played = whole(hand.played) }
		end
	end
	return { list = out }
end

-- What is still in the deck, as the game's own deck view tells: a card that was dealt face down counts as still in it.
local function read_deck()
	if not in_run() or not G.playing_cards then return { left = 0, total = 0, suits = list() } end
	local left, stones, by_suit = 0, 0, {}
	for _, suit in ipairs(SUIT_ORDER) do
		by_suit[suit] = list()
		for i = 1, 13 do by_suit[suit][i] = 0 end
	end
	for _, card in ipairs(G.playing_cards) do
		if card.area == G.deck or card.ability.wheel_flipped then
			left = left + 1
			local ranks, at = by_suit[card.base.suit], (card.base.id or 0) - 1
			if is_stone(card) then
				stones = stones + 1
			elseif ranks and ranks[at] then
				ranks[at] = ranks[at] + 1
			end
		end
	end
	local suits = list()
	for i, suit in ipairs(SUIT_ORDER) do suits[i] = { suit = SUITS[suit], ranks = by_suit[suit] } end
	return { left = left, total = #G.playing_cards, stones = stones > 0 and stones or nil, suits = suits }
end

---------------------------------------------------------------------------------------------------
-- The score of the selected cards

local function step_of(step)
	if step.rule == "blind" then
		local blind = G.GAME.blind
		return { who = name_of("Blind", blind.config.blind.key) or clean(blind.name), text = clean(blind.loc_debuff_text) }
	elseif step.rule == "deck" then
		local ok, text = pcall(localize, "k_balanced")
		local center = G.GAME.selected_back.effect.center
		return { who = name_of("Back", center.key) or clean(G.GAME.selected_back.name), text = ok and clean(text) or nil }
	end
	local card, extra, amount, kind = step.card, step.extra or {}, step.amount, step.kind
	local out = {}
	local center = card and card.config and card.config.center
	if card and card.ability and card.ability.set == "Joker" then
		out.who = name_of("Joker", center.key) or card.ability.name
		out.joker = center.key
	elseif card and card.ability and card.ability.consumeable then
		out.who = name_of(card.ability.set, center.key) or card.ability.name
	elseif card and card.base and card.base.id then
		out.card = face(card)
	end
	if kind == "chips" then out.chips = amount
	elseif kind == "mult" or kind == "h_mult" then out.mult = amount
	elseif kind == "x_mult" or kind == "h_x_mult" then out.times = amount
	elseif kind == "dollars" then out.money = amount
	elseif kind == "debuff" then out.off = true
	end
	if type(extra) == "table" then
		out.chips = out.chips or extra.chip_mod
		out.mult = out.mult or extra.mult_mod
		out.times = out.times or extra.Xmult_mod or extra.x_mult_mod
		if not (out.chips or out.mult or out.times or out.money) then out.text = clean(extra.message) end
	end
	for _, key in ipairs({ "chips", "mult", "times", "money" }) do
		if type(out[key]) ~= "number" then out[key] = nil end
	end
	if out.chips or out.mult or out.times or out.money or out.text or out.off then return out end
end

-- The steps with luck on every roll. Those that do not come without it are marked.
local function steps_of(sure, lucky)
	local certain, out, more = {}, list(), 0
	local function id(step) return link_part.encode(step) end
	for _, step in ipairs(sure.steps) do
		local s = step_of(step)
		if s then certain[id(s)] = (certain[id(s)] or 0) + 1 end
	end
	for _, step in ipairs(lucky.steps) do
		local s = step_of(step)
		if s then
			local key = id(s)
			if (certain[key] or 0) > 0 then certain[key] = certain[key] - 1 else s.chance = true end
			if #out < MAX_STEPS then out[#out + 1] = s else more = more + 1 end
		end
	end
	return out, more > 0 and more or nil
end

local said_before -- the last answer and what it was about, to compare with what the hand really scores

local function same_list(a, b)
	if #a ~= #b then return false end
	for i = 1, #a do
		if a[i] ~= b[i] then return false end
	end
	return true
end
local function jokers_now()
	local out = {}
	for i, card in ipairs(G.jokers.cards) do out[i] = card end
	return out
end

-- A score too big for the game itself comes as `endless`, since a message cannot hold infinity.
local function number_or_endless(out, key, value)
	if value ~= value or value == math.huge then out.endless = true else out[key] = value end
end

local function read_score()
	if not in_run() or place() ~= "hand" then return { cards = list() } end
	local chosen, cards, unseen = {}, list(), false
	for _, card in ipairs(G.hand.highlighted) do chosen[card] = true end
	local ordered = {}
	for _, card in ipairs(G.hand.cards) do
		if chosen[card] then
			ordered[#ordered + 1] = card
			if card.facing == "back" then unseen = true end
			cards[#cards + 1] = card.facing == "back" and { hidden = true } or face(card)
		end
	end
	said_before = nil
	if #ordered == 0 then return { cards = cards } end
	for _, joker in ipairs(G.jokers.cards) do unseen = unseen or joker.facing == "back" end
	if unseen then return { cards = cards, why = "hidden" } end

	local sure, err = dry.once(ordered, false)
	if not sure then error(err, 0) end
	local lucky = sure
	if sure.rolled then
		lucky, err = dry.once(ordered, true)
		if not lucky then error(err, 0) end
	end
	local low, high = sure, lucky
	if high.score < low.score then low, high = high, low end

	local level = G.GAME.hands[sure.hand]
	local out = { cards = cards, hand = clean(sure.shown) or hand_name(sure.hand), level = level and whole(level.level), have = whole(G.GAME.chips) }
	number_or_endless(out, "low", low.score)
	number_or_endless(out, "high", high.score)
	out.chips, out.mult = high.chips, high.mult
	if low.score ~= high.score then out.lowChips, out.lowMult = low.chips, low.mult end
	if sure.dollars ~= 0 or lucky.dollars ~= 0 then out.money, out.moneyHigh = sure.dollars, lucky.dollars end
	if sure.forbidden then out.why = "forbidden" end
	if sure.unseen then out.unseen = true end
	if sure.hook then out.hook = true end
	out.steps, out.more = steps_of(sure, lucky)
	said_before = { low = low.score, high = high.score, sure = not (sure.hook or sure.unseen), cards = chosen, count = #ordered, jokers = jokers_now() }
	return out
end

-- Asking again costs two dry runs, so it only happens when something on the table changed.
local function table_key()
	if not in_run() or place() ~= "hand" then return "none" end
	local parts, game = {}, G.GAME
	local function add(x) parts[#parts + 1] = tostring(x) end
	add(game.dollars) add(game.chips) add(game.current_round.hands_left) add(game.current_round.discards_left)
	add(game.blind and game.blind.disabled) add(game.blind and game.blind.name)
	local chosen = {}
	for _, card in ipairs(G.hand.highlighted) do chosen[card] = true end
	for _, area in ipairs({ G.hand, G.jokers, G.consumeables }) do
		for _, card in ipairs(area.cards) do
			local a = card.ability
			add(card) add(card.facing) add(card.debuff) add(chosen[card]) add(card.seal) add(card.base and card.base.id) add(card.base and card.base.suit)
			add(card.edition and card.edition.type) add(a.name) add(a.mult) add(a.x_mult) add(a.extra) add(a.perma_bonus)
			if type(a.extra) == "table" then for _, v in pairs(a.extra) do add(v) end end
		end
	end
	for _, key in ipairs(G.handlist or {}) do add(game.hands[key] and game.hands[key].level) end
	return table.concat(parts, " ")
end

---------------------------------------------------------------------------------------------------
-- Did it come true? Every hand that is played is checked, and a difference goes to the page and the log.

local watching
local before_hand = false -- we saw the table before this hand, so we know what it had scored by then

-- Whoever plays right after a tap plays other cards than those we counted. They come to the middle one by one.
local function look_at_played()
	local said = watching.said
	if not said then return end
	for _, card in ipairs(G.play.cards) do
		if not watching.cards[card] then watching.cards[card], watching.count = true, watching.count + 1 end
		if not said.cards[card] then watching.other = true end
	end
end

local function watch_hand()
	local where = in_run() and place() or "menu"
	if where == "scoring" then
		if not watching then
			watching = { from = before_hand and G.GAME.chips or nil, said = said_before, cards = {}, count = 0 }
			watching.other = not said_before or not same_list(said_before.jokers, jokers_now())
		end
		look_at_played()
		return
	end
	before_hand = where ~= "menu"
	if watching then
		local from, promise = watching.from, watching.said
		if promise and (watching.other or watching.count ~= promise.count) then promise = nil end
		watching, said_before = nil, nil
		if not from then last_hand = nil return end
		local got = whole(G.GAME.chips - from)
		if where == "menu" or not got or got ~= got or got == math.huge or got < 0 then last_hand = nil return end
		last_hand = { score = got }
		if promise and promise.sure then
			-- Big numbers lose their last digits when the game adds them up.
			local slack = math.abs(G.GAME.chips) * 1e-9 + 0.5
			last_hand.right = got >= promise.low - slack and got <= promise.high + slack
			if not last_hand.right then log(string.format("hand scored %.0f, we said %.0f to %.0f: WRONG", got, promise.low, promise.high)) end
		end
	end
	if where == "menu" then last_hand = nil end
end

-- Without a connection nobody looks, so what we saw before it is no use afterwards.
local function forget() watching, said_before, last_hand, before_hand = nil, nil, nil, false end

---------------------------------------------------------------------------------------------------
-- The loop. Three failures in a row turn off the part that fails; the game goes on.

local failed, slowest = {}, {}
local link, clock

local function part(name, fn)
	if failed[name] == "off" then return end
	local from = clock()
	local ok, err = pcall(fn)
	local ms = (clock() - from) * 1000
	if ms > (slowest[name] or 4) * 1.5 then
		slowest[name] = ms
		log(string.format("%s took %.1f ms", name, ms))
	end
	if ok then
		if err ~= "idle" then failed[name] = nil end -- a look at which nothing was tried is no success
		return
	end
	failed[name] = (failed[name] or 0) + 1
	log("error in " .. name .. ": " .. tostring(err))
	if failed[name] >= 3 then
		failed[name] = "off"
		log(name .. " is off now")
	end
end

local key_was, key_new, unsupported, looked_at = nil, nil, nil, 0
local place_sent, table_at = nil, 0

local function look()
	if unsupported == nil then
		if not G or not G.STAGES or not G.STATES then return end
		unsupported = dry.missing() or false
		if unsupported then log("this version of the game has no " .. unsupported) end
	end
	link.publish("hello", { exporter = VERSION, game = clean(rawget(_G, "VERSION") or G.VERSION) })
	if unsupported then return link.publish("status", { stage = "unsupported" }) end
	part("the played hand", watch_hand)
	link.publish("status", { stage = in_run() and "playing" or "menu", score = failed.score ~= "off" })
	part("table", function()
		local now = read_table()
		if now.place == "scoring" and place_sent == "scoring" and clock() - table_at < COUNTING then return end
		place_sent, table_at = now.place, clock()
		link.publish("table", now)
	end)
	part("hands", function() link.publish("hands", read_hands()) end)
	part("deck", function() link.publish("deck", read_deck()) end)
	part("score", function()
		if G.STATE == G.STATES.HAND_PLAYED then -- the page keeps what it said while the hand is counted, unless other cards were played
			if watching and watching.other then link.publish("score", { cards = list() }) end
			return "idle"
		end
		local key = table_key()
		local settled = key == key_new
		key_new = key
		if key == key_was or not settled then return "idle" end -- still being tapped or dragged
		key_was = key -- also when it fails: this hand is not tried again, the next one is
		local ok, out = pcall(read_score)
		link.publish("score", ok and out or { cards = list(), why = "failed" })
		if not ok then error(out, 0) end
	end)
	if failed.score == "off" then link.publish("score", { cards = list() }) end
end

function M.step()
	link.step()
	if not link.connected then
		key_was = nil
		return forget()
	end
	local t = clock()
	if t - looked_at < EVERY then return end
	looked_at = t
	look()
end

function M.start(with)
	with = with or {}
	local socket = with.socket or require("socket")
	clock = with.clock or love.timer.getTime -- not the time of day, which can be set back
	log("version " .. VERSION .. ", port " .. PORT)
	local token = with.token or os.getenv("DROIDDECK_COMPANION_TOKEN")
	if not token then return log("not started by DroidDeck with this companion on: nothing to do") end
	link = link_part.new({ port = PORT, token = token, topics = TOPICS, log = log, clock = clock, socket = socket,
		session = tostring(floor(socket.gettime() * 1000)) })

	local update, broken = love.update, 0
	function love.update(...)
		if broken < 3 then
			local ok, err = pcall(M.step)
			if ok then broken = 0 else
				broken = broken + 1
				log("failed: " .. tostring(err))
				if broken >= 3 then log("stopped; the game goes on without it") pcall(link.drop, "stopped") end
			end
		end
		return update(...)
	end
end

M.log = log
return M
