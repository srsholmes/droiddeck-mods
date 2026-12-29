-- The display of the tiny game: which part has which opacity. It works like the real one where that matters to the plugin:
-- every step of the player shows it again, some functions take an opacity and some do not, and one waits in the middle.
ALPHA, NEXT_ID = {}, 100
local function id() NEXT_ID = NEXT_ID + 1 return NEXT_ID end
function SetAlpha(a) for _, i in pairs(a.Ids or { a.Id }) do if ALPHA[i] then ALPHA[i] = a.Fraction end end end
function Destroy(a) for _, i in pairs(a.Ids or { a.Id }) do ALPHA[i] = nil end end
function UseableOff() end
function GetIndex(t, v) for i, x in ipairs(t) do if x == v then return i end end return 0 end
function thread(f, ...) local co = coroutine.create(f) assert(coroutine.resume(co, ...)) end
local function new(name) local i = id() ALPHA[i] = 0 return { Id = i, Name = name } end

HUDScreen = { Components = {}, SlottedTraitOrder = { "Melee", "Ranged" }, SlottedTraitComponents = {}, ActiveTraitComponents = {} }
for _, name in ipairs({ "MoneyIcon", "RerollIcon", "ResourceBackingShadow", "HealthBack", "HealthBuffer", "ManaMeterBack", "AttackSlotIcon" }) do HUDScreen.Components[name] = new(name) end
local function set(name, to) SetAlpha({ Id = HUDScreen.Components[name].Id, Fraction = to }) end
function CreateLifePip() local pip = new() ALPHA[pip.Id] = 1 table.insert(ScreenAnchors.LifePipIds, pip.Id) end
function RecreateLifePips()
	Destroy({ Ids = ScreenAnchors.LifePipIds or {} })
	ScreenAnchors.LifePipIds = {}
	for _ = 1, 2 do CreateLifePip() end
end
function UpdateHealthUI(args)
	args = args or {}
	if ShowingCombatUI then set("HealthBuffer", args.Fraction or 1) end
	if (args.FalloffDelay or 1) > 0 then coroutine.yield() end
	FALLOFF = (FALLOFF or 0) + 1
end
function ShowHealthUI(args)
	args = args or {}
	if BROKEN_HEALTH then error("no health bar") end
	if not args.IgnoreLifePips then RecreateLifePips() end
	set("HealthBack", args.Fraction or 1)
	UpdateHealthUI({ FalloffDelay = 0, Fraction = args.Fraction })
end
function HideHealthUI() set("HealthBack", 0) set("HealthBuffer", 0) Destroy({ Ids = ScreenAnchors.LifePipIds or {} }) end
function ShowManaMeter(args) set("ManaMeterBack", (args or {}).Fraction or 1) end
function HideManaMeter() set("ManaMeterBack", 0) end
function ShowMoneyUI(args) if ShowingCombatUI then set("MoneyIcon", (args or {}).Fraction or 1) end end
function HideMoneyUI() set("MoneyIcon", 0) end
MapState = MapState or {}
MapState.MoneyUI = { Floating = 0 }
FLASHES = {}
function CreateAnimation(a) FLASHES[#FLASHES + 1] = a.Name return a.Name end
function PulseText(a) FLASHES[#FLASHES + 1] = a.Id == HUDScreen.Components.HealthBack.Id and "number" or "text" end
function MoneyGainPresentation(amount, delta) CreateAnimation({ Name = "+" .. delta }) end
function ShowRerollUI(args) if ShowingCombatUI then set("RerollIcon", (args or {}).Fraction or 1) end end
function HideRerollUI() set("RerollIcon", 0) end
function ShowResourceUIs(args) ShowMoneyUI(args) ShowRerollUI(args) set("ResourceBackingShadow", 1) end

function GetExistingUITrait(trait) return trait.AnchorId and trait end
function HUDHideTrait(trait) SetAlpha({ Ids = { trait.AnchorId, trait.TraitInfoCardId }, Fraction = 0 }) end
function HUDShowTrait(trait, args) SetAlpha({ Ids = { trait.AnchorId }, Fraction = (args or {}).Fraction or 1 }) UpdateTraitNumber(trait) end
function UpdateTraitNumber(trait) if not trait.TraitInfoCardId then trait.TraitInfoCardId = new().Id end ALPHA[trait.TraitInfoCardId] = 1 end
function TraitUIAdd(trait, args)
	if trait.AnchorId then return UpdateTraitNumber(trait) end
	trait.AnchorId = new().Id
	local slotted = GetIndex(HUDScreen.SlottedTraitOrder, trait.Slot) > 0
	HUDScreen[slotted and "SlottedTraitComponents" or "ActiveTraitComponents"][trait.AnchorId] = { TraitData = trait }
	if args and args.Show then HUDShowTrait(trait) end
end
local function icons(which) return pairs(HUDScreen[which]) end
function ShowTraitUI(args)
	args = args or {}
	if BROKEN_ICONS then HUDScreen.SlottedTraitComponents.bad = {} end
	for _, trait in ipairs(CurrentRun.Hero.Traits) do TraitUIAdd(trait) end
	for _, c in icons("SlottedTraitComponents") do if c.TraitData then HUDShowTrait(c.TraitData, args) end end
	for _, c in icons("ActiveTraitComponents") do HUDShowTrait(c.TraitData, args) end
	set("AttackSlotIcon", args.Fraction or 1)
end
function HideTraitUI(args)
	for _, c in icons("SlottedTraitComponents") do HUDHideTrait(c.TraitData) end
	if not (args or {}).KeepActiveComponents then for _, c in icons("ActiveTraitComponents") do HUDHideTrait(c.TraitData) end end
	set("AttackSlotIcon", 0)
end
function ShowCombatUI(args)
	ShowingCombatUI = true
	ShowHealthUI(args) ShowManaMeter(args) ShowTraitUI(args) ShowResourceUIs()
end
function HideCombatUI() ShowingCombatUI = nil HideTraitUI() HideMoneyUI() HideRerollUI() set("ResourceBackingShadow", 0) HideManaMeter() HideHealthUI() end

DISPLAY = { "ShowHealthUI", "UpdateHealthUI", "ShowManaMeter", "ShowMoneyUI", "ShowRerollUI", "ShowResourceUIs", "ShowTraitUI", "TraitUIAdd", "UpdateTraitNumber", "RecreateLifePips", "CreateLifePip", "MoneyGainPresentation", "CreateAnimation", "PulseText" }
ORIGINAL = {}
for _, name in ipairs(DISPLAY) do ORIGINAL[name] = _G[name] end
function untouched() for _, name in ipairs(DISPLAY) do if _G[name] ~= ORIGINAL[name] then return false end end return true end
-- What the player can see, in words.
function visible()
	local out = {}
	for name, c in pairs(HUDScreen.Components) do if ALPHA[c.Id] > 0 then out[#out + 1] = name end end
	for _, i in ipairs(ScreenAnchors.LifePipIds or {}) do if (ALPHA[i] or 0) > 0 then out[#out + 1] = "Life" end end
	for _, which in ipairs({ "SlottedTraitComponents", "ActiveTraitComponents" }) do
		for i, c in icons(which) do
			if c.TraitData and ALPHA[i] > 0 then out[#out + 1] = c.TraitData.Name end
			if c.TraitData and (ALPHA[c.TraitData.TraitInfoCardId] or 0) > 0 then out[#out + 1] = c.TraitData.Name .. " number" end
		end
	end
	table.sort(out)
	return table.concat(out, ",")
end
