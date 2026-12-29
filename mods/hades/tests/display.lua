-- An engine that only remembers the opacity of each thing on screen and of the text on it. Written for these tests.
-- D.shown(part) counts what can be seen of a part, by the names the game's scripts use for their things.
local D = { calls = 0 }
local next_, alpha, text = 5000, {}, {}

local function each(a, fn) for _, id in pairs(a.Ids or { a.Id }) do if id then fn(id) end end end
function D.new() next_ = next_ + 1 alpha[next_] = 1 return next_ end
function CreateScreenObstacle() return D.new() end
SpawnObstacle = CreateScreenObstacle
function IdExists(a) return alpha[a.Id] ~= nil end
-- Text that fades with its thing has no opacity of its own.
function CreateTextBox(a) if not (a.DataProperties and a.DataProperties.OpacityWithOwner) then text[a.Id] = 1 end end
function DestroyTextBox(a) each(a, function(id) text[id] = nil end) end
function Destroy(a) each(a, function(id) alpha[id], text[id] = nil, nil end) end
function SetAlpha(a)
	D.calls = D.calls + 1
	if D.broken then error("no such thing") end
	each(a, function(id) if alpha[id] then alpha[id] = a.Fraction end end)
end
function ModifyTextBox(a) if a.FadeTarget then each(a, function(id) if text[id] then text[id] = a.FadeTarget end end) end end
function FadeObstacleIn(a)
	SetAlpha({ Ids = a.Ids, Id = a.Id, Fraction = 1 })
	if a.IncludeText then ModifyTextBox({ Ids = a.Ids, Id = a.Id, FadeTarget = 1 }) end
end
D.playing = {}
function CreateAnimation(a) if a.DestinationId then D.playing[a.Name] = a.DestinationId end end
function StopAnimation(a) if D.playing[a.Name] == a.DestinationId then D.playing[a.Name] = nil end end
function HideObstacle(a)
	SetAlpha({ Ids = a.Ids, Id = a.Id, Fraction = 0 })
	if a.IncludeText then ModifyTextBox({ Ids = a.Ids, Id = a.Id, FadeTarget = 0 }) end
end

local NAMES = {
	money = { "MoneyIcon", "Reroll", "MoneyDelta", "ResourceAnchorIds", "ResourceDeltaIds" },
	boons = { "TraitBacking", "TraitPlaceholderIcons" },
	health = { "HealthBack", "HealthRally", "HealthFill", "HealthFlash", "BadgeId", "LifePipIds", "SuperMeterIcon", "SuperMeterCap", "SuperMeterHint", "SuperPipIds", "SuperPipBackingIds" },
}
local SLOTS = { Melee = true, Secondary = true, Ranged = true, Rush = true, Shout = true }
function D.shown(part)
	local n = 0
	local function look(id)
		if type(id) == "table" then for _, one in pairs(id) do look(one) end return end
		if id and (alpha[id] or 0) > 0 and not (text[id] == 0) or id and (text[id] or 0) > 0 then n = n + 1 end
	end
	for _, name in ipairs(NAMES[part] or {}) do look(ScreenAnchors[name]) end
	for _, trait in pairs(CurrentRun.Hero.Traits) do
		local slot = SLOTS[trait.Slot] and "boons" or "rest"
		if slot == part then for _, key in ipairs({ "AnchorId", "TraitIconOverlay", "TraitActiveOverlay", "TraitInfoCardId" }) do look(trait[key]) end end
	end
	return n
end

-- What HadesDS.exe would have written, read back the way the game reads a file.
function D.order(words) D.words = words end
function loadfile(path, mode, env)
	assert(mode == "t" and next(env) == nil, "the file gets nothing to call")
	if path ~= "../HadesDS-hide.lua" or not D.words then return nil, "no file" end
	return (loadstring or load)('return "' .. D.words .. '"')
end
return D
