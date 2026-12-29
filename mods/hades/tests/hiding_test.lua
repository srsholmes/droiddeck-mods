-- Hiding parts of the display of a small invented game. Usage: lua hiding_test.lua <package folder> <output file>
local here, output = arg[1], arg[2]
local E = dofile(here .. "/tests/engine.lua")
local D = dofile(here .. "/tests/display.lua")
local all = {}

function GetDisplayName(a) return a.Text end
function HasDisplayName() return true end
function IsGameStateEligible() return true end
function IsScreenOpen() return false end
ActiveScreens, TraitData, LootData, BoonInfoScreenData = {}, {}, {}, {}
GameState = {}
CurrentRun = { Money = 5, NumRerolls = 2, CurrentRoom = { Name = "A_Combat01", RoomSetName = "Tartarus" },
	Hero = { Health = 40, MaxHealth = 50, Traits = { { Name = "Strike", Slot = "Melee" }, { Name = "Collar", Slot = "Keepsake" }, { Name = "Curse", RemainingUses = 3 } } } }

local function withText() local id = D.new() CreateTextBox({ Id = id }) return id end
local function draw()
	local d = D.new
	ScreenAnchors = { MoneyIcon = withText(), Reroll = withText(), MoneyDelta = withText(), ResourceAnchorIds = { Gems = d(), Keys = d() }, ResourceShowing = { Gems = true }, ResourceDeltaIds = { Gems = withText() },
		TraitBacking = d(), TraitPlaceholderIcons = { d(), d() }, TraitPlaceholderFrames = { d(), d(), d() },
		HealthBack = withText(), HealthRally = d(), HealthFill = d(), HealthFlash = d(), LifePipIds = { d(), d() }, SuperMeterIcon = d(), SuperMeterCap = d(), SuperMeterHint = d(), SuperPipIds = { d() }, SuperPipBackingIds = { d() } }
	SetAlpha({ Id = ScreenAnchors.ResourceAnchorIds.Keys, Fraction = 0 }) -- the game keeps it, out of sight
	ModifyTextBox({ Id = ScreenAnchors.MoneyDelta, FadeTarget = 0 }) -- the "+5" has faded
	ModifyTextBox({ Id = ScreenAnchors.ResourceDeltaIds.Gems, FadeTarget = 0 })
	SetAlpha({ Ids = { ScreenAnchors.MoneyDelta, ScreenAnchors.ResourceDeltaIds.Gems }, Fraction = 0 })
	for _, trait in ipairs(CurrentRun.Hero.Traits) do trait.AnchorId, trait.TraitIconOverlay, trait.TraitInfoCardId = d(), d(), withText() end
end
local PARTS = { "money", "boons", "health", "rest" }
local function picture()
	local n = {}
	for i, part in ipairs(PARTS) do n[i] = D.shown(part) end
	return table.concat(n, " ")
end
local function is(want, what) if picture() ~= want then error((what or "") .. ": " .. picture() .. ", not " .. want, 2) end end
local function after(seconds)
	E.run(seconds)
	local lines = E.take()
	for _, line in ipairs(lines) do all[#all + 1] = line end
	return lines
end
local function says(lines, piece) assert((E.newest("context", lines) or ""):find(piece, 1, true), piece .. " not in " .. tostring(E.newest("context", lines))) end

draw()
local whole = picture()
dofile(here .. "/game/HadesDS/Exporter.lua")
E.fire("load", "A_Combat01")
D.calls = 0
local lines = after(3)
is(whole, "nothing asked for") assert(D.calls == 0 and E.waiting() == 1, "without an order nothing is touched")
assert(not E.newest("context", lines):find("hidden", 1, true))

local gone = { money = 1, boons = 2, health = 3 }
local n = 0
local function order(words) n = n + 1 D.order(n .. (words == "" and "" or " " .. words)) end
local function without(...)
	local left = {}
	for each in whole:gmatch("%d+") do left[#left + 1] = each end
	for _, part in ipairs({ ... }) do left[gone[part]] = "0" end
	return table.concat(left, " ")
end
for part in pairs(gone) do
	order(part)
	says(after(0.7), '"hidden":["' .. part .. '"]') is(without(part), part)
	order("")
	lines = after(0.7)
	assert(not E.newest("context", lines):find("hidden", 1, true)) is(whole, part .. " is back as it was")
end

local pulsed = {}
local function gamePulse(a) pulsed[#pulsed + 1] = a.ScreenAnchorReference or a.Id end
PulseText = gamePulse
local gameAnimation = CreateAnimation
local function pulses() pulsed = {} PulseText({ ScreenAnchorReference = "HealthBack" }) PulseText({ ScreenAnchorReference = "GunUI" }) PulseText({ Id = 7 }) return table.concat(pulsed, " ") end
order("money") after(0.7) assert(PulseText == gamePulse, "the game's own while the health is shown")
order("health") after(0.7) assert(pulses() == "GunUI 7", "the hidden number does not pulse, others do")
order("") after(0.7) assert(PulseText == gamePulse and pulses() == "HealthBack GunUI 7", "and the game has its own back")

-- The bar's pulse is never made, not even for a frame; the same picture elsewhere is.
order("health") after(0.7)
CreateAnimation({ Name = "HealthBarLowPulseA", DestinationId = ScreenAnchors.HealthBack }) assert(not D.playing.HealthBarLowPulseA, "not for a frame")
CreateAnimation({ Name = "HealthBarLowPulseA", DestinationId = -5 }) assert(D.playing.HealthBarLowPulseA == -5, "elsewhere")
order("") after(0.7) assert(CreateAnimation == gameAnimation, "the game has its own back") D.playing = {}

-- What the game draws or lights up again is gone by the next frame.
order("money boons health")
says(after(0.7), '"hidden":["money","boons","health"]')
draw() after(0.05) is(without("money", "boons", "health"), "drawn anew")
ModifyTextBox({ Id = ScreenAnchors.HealthBack, FadeTarget = 1 }) SetAlpha({ Id = ScreenAnchors.ResourceAnchorIds.Gems, Fraction = 1 })
after(0.05) is(without("money", "boons", "health"), "after a hit and a gain")
local function pulse() for name, on in pairs({ HealthBarLowPulseA = "HealthBack", HealthBarFlash = "HealthFlash", HitFx = "HealthBack" }) do CreateAnimation({ Name = name, DestinationId = ScreenAnchors[on] }) end end
pulse() after(0.05) assert(not D.playing.HealthBarLowPulseA and not D.playing.HealthBarFlash and D.playing.HitFx, "the pulse goes with the bar, and nothing else")
order("money boons") after(0.7) pulse() after(0.1) assert(D.playing.HealthBarLowPulseA and D.playing.HealthBarFlash, "and comes back with it")
order("money boons health") after(0.7)

-- The game's boon list lies over the column and has it back while it is open.
ActiveScreens.TraitTrayScreen = {} after(0.1) is(without("money", "health"), "the boon list")
ActiveScreens.TraitTrayScreen = nil after(0.1) is(without("money", "boons", "health"), "the boon list closed")

-- The page says nothing for 15 seconds; then a new word from it.
after(9) is(without("money", "boons", "health"), "9 seconds")
after(6) is(whole, "silence")
after(2) assert(E.waiting() == 1, "nothing left running")
order("health") after(0.7) is(without("health"), "a new word")

-- The link is lost: HadesDS.exe removes the file.
D.order(nil) after(0.7) is(whole, "no file")

-- Words nobody knows, and a file that is none of ours.
for _, words in ipairs({ "9 Money boss healthy", "x", "", string.rep("money ", 40) }) do D.order(words) after(0.7) is(whole, words) end

-- Not outside a run, and not over a load that drops the waiting threads.
order("money") after(0.7) is(without("money"))
CurrentRun.Hero.IsDead = true after(0.7) is(whole, "dead") CurrentRun.Hero.IsDead = nil
order("money") after(0.7) is(without("money"), "alive")
E.dropThreads() draw() E.fire("load", "A_Combat02") after(0.7) is(without("money"), "the next room")
order("") after(0.7) is(whole, "and back")

-- One error is forgiven; three in a row turn off the hiding, not the page, and nothing stays hidden.
order("money") after(0.7)
D.broken = true after(0.02) D.broken = nil after(0.2) is(without("money"), "one error")
local pips = ScreenAnchors.LifePipIds
ScreenAnchors.LifePipIds = 5
order("money health") lines = after(1) ScreenAnchors.LifePipIds = pips is(whole, "off")
assert(not E.newest("context", lines):find("hidden", 1, true))
order("money") lines = after(12)
assert(D.shown("money") > 0, "off means off") assert(E.newest("run", lines) and not E.newest("hello", lines):find("stopped", 1, true), "the page goes on")

-- A second copy of the exporter takes over; one that gives up leaves nothing hidden.
draw() order("money")
dofile(here .. "/game/HadesDS/Exporter.lua")
E.fire("load", "A_Combat03") after(1.2) assert(D.shown("money") == 0)
CurrentRun.Hero.Traits = "broken" after(4) CurrentRun.Hero.Traits = {}
assert(D.shown("money") > 0 and E.waiting() == 0, "stopped, and shown again")

local file = assert(io.open(output, "w"))
for _, l in ipairs(all) do file:write(l, "\n") end
file:close()
E.realPrint("hiding: ok on " .. _VERSION .. "\n")
