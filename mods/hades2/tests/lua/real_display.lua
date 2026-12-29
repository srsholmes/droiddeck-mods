-- The game's own display functions, with an engine that only remembers each picture's opacity. Returns what goes wrong, in words.
local alpha, next, wrong = {}, 5000, {}
local function id(a) next = next + 1 alpha[next] = a or 1 return next end
function SetAlpha(a) for _, i in pairs(a.Ids or { a.Id }) do if alpha[i] then alpha[i] = a.Fraction end end end
function Destroy(a) for _, i in pairs(a.Ids or { a.Id }) do alpha[i] = nil end end
function CreateScreenObstacle(a) return id(a.AlphaTarget or a.Alpha) end
function CreateScreenComponent() return { Id = id() } end
for _, name in ipairs({ "SetAnimation", "ModifyTextBox", "CreateTextBox", "DestroyTextBox", "SetAnimationFrameTarget", "Attach", "AttachLua", "UseableOn", "UseableOff",
	"CreateAnimation", "StopAnimation", "Teleport", "UnzeroMouseTether", "ShowObjectivesUI", "HideObjectivesUI", "UpdateSpellActiveStatus", "TraitUIActivateTraits", "UpdateTraitSummary" }) do _G[name] = function() end end
-- The game's own thread(), without its pool and its debug hooks.
function thread(f, ...) local co = coroutine.create(f) local ok, err = coroutine.resume(co, ...) if not ok then wrong[#wrong + 1] = tostring(err) end end
function GetWeaponData() return {} end
function GetManaSpendCost() return 50 end
function GetHeroMaxAvailableHealth() return 100 end
function GetHeroMaxAvailableMana() return 50 end

HUDScreen = DeepCopyTable(ScreenData.HUD)
HUDScreen.Components, HUDScreen.SlottedTraitComponents, HUDScreen.ActiveTraitComponents = {}, {}, {}
for name, data in pairs(ScreenData.HUD.ComponentData) do if type(data) == "table" then local c = DeepCopyTable(data) c.Id = id(0) HUDScreen.Components[name] = c end end
HUDScreen.Components.ResourceBackingShadow.ShowAlpha = HUDScreen.Components.ResourceBackingShadow.ShowAlpha or 1
ConfigOptionCache = { ShowUIAnimations = true, HUDOpacity = 0.9 }
CombatUI.AutoHideEnabled = false
MapState.CombatUIHide, MapState.ObjectiveUIHide = {}, {}
SessionMapState.HUDTraitsShown, SessionState = {}, SessionState or {}
CurrentHubRoom, ScreenHeight, UIScriptsDeferred = nil, 1080, {}
local hero = CurrentRun.Hero
hero.HealthBuffer, hero.InvulnerableFlags, hero.MaxLastStands, hero.LastStands, CurrentRun.SpellCharge = 10, {}, 2, { { Icon = "A" }, { Icon = "B" } }, 0

local function on(i) return (alpha[i] or 0) > 0 end
local function seen()
	local out, c = {}, HUDScreen.Components
	for part, names in pairs({ money = { "MoneyIcon", "RerollIcon", "ResourceBackingShadow" }, health = { "HealthBack", "HealthFill", "HealthFalloff", "HealthBuffer", "HealthReserve", "ManaMeterBack", "ManaMeterFill" },
		boons = { "AttackSlotIcon", "CastSlotIcon" } }) do
		for _, name in ipairs(names) do if on(c[name].Id) then out[part] = (out[part] or 0) + 1 end end
	end
	for _, i in ipairs(ScreenAnchors.LifePipIds or {}) do if on(i) then out.health = (out.health or 0) + 1 end end
	for _, t in pairs(HUDScreen.SlottedTraitComponents) do
		for _, key in ipairs({ "AnchorId", "TraitInfoCardId", "TraitIconOverlay" }) do if on(t.TraitData[key]) then out.boons = (out.boons or 0) + 1 end end
	end
	for _, t in pairs(HUDScreen.ActiveTraitComponents) do if on(t.TraitData.AnchorId) then out.rest = (out.rest or 0) + 1 end end
	return out
end
local function say(parts) INBOX = '{"c":"hide","v":1,"id":1,"args":{"parts":[' .. parts .. "]}}\n" frames(0.5) end
local function expect(what, want)
	local got = seen()
	for _, part in ipairs({ "money", "boons", "health" }) do
		if (got[part] ~= nil) ~= (want[part] or false) then wrong[#wrong + 1] = what .. ": " .. part .. (got[part] and " is there" or " is missing") end
	end
end
local ALL = { money = true, boons = true, health = true }
ShowCombatUI("Test")
expect("before", ALL)
local before = seen()
for _, part in ipairs({ "money", "boons", "health" }) do
	local rest = { money = true, boons = true, health = true, [part] = false }
	say('"' .. part .. '"')
	expect(part .. " hidden", rest)
	HideCombatUI("Test") ShowCombatUI("Test")
	expect(part .. " hidden, after a step", rest)
	RecreateLifePips() UpdateHealthUI({ FalloffDelay = 0 }) UpdateTraitNumber(hero.Traits[2])
	expect(part .. " hidden, after changes", rest)
	say("")
	expect(part .. " back", ALL)
	for k, n in pairs(before) do if seen()[k] ~= n then wrong[#wrong + 1] = part .. " back: " .. k .. " has " .. tostring(seen()[k]) .. " of " .. n end end
end
for _, l in ipairs(LOGS) do if l:find("hiding failed") or l:find("showing again failed") or l:find("cannot hide") then wrong[#wrong + 1] = l end end
return table.concat(wrong, "\n")
