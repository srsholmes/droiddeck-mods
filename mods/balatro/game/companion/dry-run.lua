-- What would the selected cards score? The game itself answers that: its own G.FUNCS.evaluate_play runs on your real cards and
-- jokers, with everything that shows, sounds or waits switched off. Before that every table it can write to is copied, and
-- afterwards put back as it was, all within one call and so within one frame. The rules are never written down here, so
-- there is no list of jokers to keep up to date.
--
-- Chance: we never look at what the game's dice will say. The hand runs twice, once with every roll lost and once with every
-- roll won, and both scores are shown. `rolled` says whether there was any roll: without one, once is enough.

local M = {}

local pairs, ipairs, next, type, rawget, rawset, getmetatable = pairs, ipairs, next, type, rawget, rawset, getmetatable
local floor = math.floor

---------------------------------------------------------------------------------------------------
-- Copying and putting back

local Keeper = {}
Keeper.__index = Keeper

-- One table, as it is now.
function Keeper:flat(t)
	if type(t) ~= "table" or self.was[t] then return end
	local copy = {}
	for k, v in next, t do copy[k] = v end
	self.was[t] = copy
	self.order[#self.order + 1] = t
end

-- A table and the plain tables in it. Things of the game with a class (cards, areas, pictures) are left out: those that
-- scoring changes are named in keep_all.
function Keeper:deep(t)
	if type(t) ~= "table" or self.was[t] then return end
	self:flat(t)
	for _, v in next, self.was[t] do
		if type(v) == "table" and getmetatable(v) == nil then self:deep(v) end
	end
end

function Keeper:put_back()
	for i = #self.order, 1, -1 do
		local t = self.order[i]
		local was = self.was[t]
		for k in next, t do
			if was[k] == nil then rawset(t, k, nil) end
		end
		for k, v in next, was do
			if rawget(t, k) ~= v then rawset(t, k, v) end
		end
	end
end

local function keep_card(keep, card)
	keep:flat(card)
	for _, key in ipairs({ "ability", "base", "edition", "T" }) do keep:deep(card[key]) end
	keep:flat(card.config)
	keep:flat(card.states)
end

local function keep_all()
	local keep = setmetatable({ was = {}, order = {} }, Keeper)
	keep:flat(_G)
	keep:flat(G)
	keep:flat(Card)
	keep:flat(CardArea)
	keep:flat(G.E_MANAGER)
	keep:flat(G.ROOM)
	keep:deep(G.GAME)
	for _, thing in ipairs({ G.GAME.blind, G.GAME.selected_back }) do
		keep:flat(thing)
		for _, key in ipairs({ "config", "effect", "hands" }) do keep:deep(rawget(thing, key)) end
	end
	keep:flat(G.playing_cards)
	for _, area in ipairs({ G.hand, G.play, G.jokers, G.consumeables, G.deck, G.discard }) do
		keep:flat(area)
		for _, key in ipairs({ "cards", "highlighted", "config" }) do keep:flat(rawget(area, key)) end
	end
	for _, area in ipairs({ G.hand, G.play, G.jokers, G.consumeables }) do
		for _, card in ipairs(area.cards) do keep_card(keep, card) end
	end
	return keep
end

---------------------------------------------------------------------------------------------------
-- What must not happen for real

local function nothing() end

-- A copy of a card without a picture, for jokers that add one while the hand is scored (DNA).
local function paper_copy(card)
	local seen = {}
	local function copy(t)
		if type(t) ~= "table" or getmetatable(t) ~= nil then return t end
		if seen[t] then return seen[t] end
		local new = {}
		seen[t] = new
		for k, v in next, t do new[k] = copy(v) end
		return new
	end
	local new = setmetatable({}, getmetatable(card))
	for k, v in next, card do new[k] = v end
	-- Its own `states` too: DNA makes its copy invisible first, and that must not reach the real card.
	for _, key in ipairs({ "ability", "base", "edition", "T", "states" }) do new[key] = copy(card[key]) end
	new.config = {}
	for k, v in next, card.config or {} do new.config[k] = v end
	new.children, new.area, new.highlighted = {}, nil, false
	return new
end

local function keep_still(blind)
	for _, name in ipairs({ "wiggle", "juice_up", "set_text" }) do
		if blind and blind[name] then blind[name] = nothing end
	end
end

local function quieten(run)
	G.E_MANAGER.add_event = nothing
	for _, name in ipairs({ "play_sound", "attention_text", "play_area_status_text", "delay", "check_for_unlock", "inc_career_stat",
		"set_hand_usage", "check_and_set_high_score", "discover_card", "unlock_card", "notify_alert", "draw_card", "save_run",
		"ease_hands_played", "ease_discard", "ease_chips", "ease_colour", "ease_value" }) do
		if rawget(_G, name) then _G[name] = nothing end
	end
	for _, name in ipairs({ "juice_up", "set_sprites", "start_dissolve", "start_materialize", "shatter", "flip", "add_to_deck", "remove_from_deck",
		"set_card_area", "hard_set_T", "remove" }) do
		if Card[name] then Card[name] = nothing end
	end
	keep_still(G.GAME.blind)
	copy_card = paper_copy
	function CardArea.emplace(area, card)
		area.cards[#area.cards + 1] = card
		card.area = area
	end

	-- Money moves after the count, except when the game says at once: The Ox takes it all before the jokers look at it.
	function ease_dollars(amount, at_once)
		amount = tonumber(amount) or 0
		run.dollars = run.dollars + amount
		if at_once then G.GAME.dollars = G.GAME.dollars + amount end
	end

	-- Lost rolls are just under 1, so that a chance that is certain (Oops! All 6s) still counts as won.
	function pseudoseed() return 0.5 end
	function pseudorandom(_, low, high)
		run.rolled = true
		if low and high then return run.lucky and high or low end
		return run.lucky and 0 or 0.9999999
	end
	function pseudorandom_element(list)
		local keys = {}
		for k in pairs(list) do keys[#keys + 1] = k end
		table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
		return list[keys[1]], keys[1]
	end

	-- The game says here what each card does, in the order it counts. We listen, and let it go on: it also does some of the counting.
	local say = card_eval_status_text
	function card_eval_status_text(card, kind, amount, percent, dir, extra)
		run.steps[#run.steps + 1] = { card = card, kind = kind, amount = amount, extra = extra }
		return say(card, kind, amount, percent, dir, extra)
	end
end

---------------------------------------------------------------------------------------------------

local function play(cards, run)
	quieten(run)
	local chosen, rest, playing = {}, {}, {}
	for _, card in ipairs(cards) do chosen[card] = true end
	for _, card in ipairs(G.hand.cards) do
		if chosen[card] then
			playing[#playing + 1] = card
			card.area = G.play
			card.T.x = #playing -- the game scores from left to right by this
		elseif card.facing ~= "back" then
			rest[#rest + 1] = card -- a card you hold but cannot see is not given away
		else
			run.unseen = true
		end
	end
	G.play.cards, G.hand.cards, G.hand.highlighted = playing, rest, {}

	-- What pressing Play does before the count.
	local round, blind = G.GAME.current_round, G.GAME.blind
	round.hands_left = round.hands_left - 1
	if blind then blind.triggered = false end
	if blind and not blind.disabled then
		if blind.name == "The Tooth" then
			G.GAME.dollars = G.GAME.dollars - #playing
			run.dollars = run.dollars - #playing
		elseif blind.name == "The Hook" and #rest > 0 then
			run.hook = true
		end
	end

	local forbids = blind and blind.debuff_hand
	if forbids then
		blind.debuff_hand = function(...)
			local no = forbids(...)
			run.forbidden = run.forbidden or (no and true or nil)
			return no
		end
	end

	-- Two rules change chips and mult without naming a card: a boss that halves them and the Plasma Deck. They get a step too.
	local modify, back = blind and blind.modify_hand, G.GAME.selected_back
	if modify then
		blind.modify_hand = function(...)
			local new_mult, new_chips, changed = modify(...)
			if changed then run.steps[#run.steps + 1] = { rule = "blind" } end
			return new_mult, new_chips, changed
		end
	end
	local effect = back and back.trigger_effect
	if effect then
		back.trigger_effect = function(...)
			local new_chips, new_mult = effect(...)
			if new_chips or new_mult then run.steps[#run.steps + 1] = { rule = "deck" } end
			return new_chips, new_mult
		end
	end

	run.hand, run.shown = G.FUNCS.get_poker_hand_info(playing) -- `shown` is translated, and tells a royal flush apart
	G.FUNCS.evaluate_play()
	run.chips, run.mult = hand_chips, mult
	run.score = floor(hand_chips * mult)
end

-- The hand once, with every roll won or lost. Gives what happened, or nil and what went wrong. The game is as before either way.
function M.once(cards, lucky)
	local run = { lucky = lucky, dollars = 0, steps = {} }
	local keep = keep_all()
	local ok, err = xpcall(function() play(cards, run) end, function(e)
		return tostring(e) .. " " .. (debug and debug.traceback("", 2) or ""):sub(1, 600)
	end)
	keep:put_back()
	if not ok then return nil, err end
	if type(run.score) ~= "number" then return nil, "no score came out" end
	return run
end

-- Everything this file leans on. If a game version has it all under the same names, it can be used.
function M.missing()
	for _, name in ipairs({ "G", "Card", "CardArea", "card_eval_status_text", "pseudorandom", "pseudoseed", "ease_dollars", "copy_card" }) do
		if rawget(_G, name) == nil then return name end
	end
	for _, name in ipairs({ "evaluate_play", "get_poker_hand_info" }) do
		if not (G.FUNCS and G.FUNCS[name]) then return "G.FUNCS." .. name end
	end
	if not (G.E_MANAGER and G.E_MANAGER.add_event) then return "G.E_MANAGER" end
end

return M
