-- Loads the player's own Hades II data scripts outside the game, with every engine call stubbed.
-- Args: scripts folder, table of display names. Nothing from the game is kept in this repository.
local dir, texts = ...
local stub = {}
local function nothing() return setmetatable({}, stub) end
stub.__index = function() return nothing() end
stub.__call = function() return nothing() end
stub.__concat = function() return "" end
stub.__len = function() return 0 end
stub.__add, stub.__sub, stub.__mul, stub.__div, stub.__unm = function() return 0 end, function() return 0 end, function() return 0 end, function() return 0 end, function() return 0 end
stub.__lt, stub.__le = function() return false end, function() return false end
MISSING, FinishedLoading = {}, false
setmetatable(_G, { __index = function(_, k) if FinishedLoading or type(k) == "string" and (k:find("Data$") or k:find("Read$")) then return nil end MISSING[k] = true; return nothing() end })
function Import(file)
	local f = assert(io.open(dir .. "/" .. file, "rb"))
	local s = f:read("*a"):gsub("^\239\187\191", "")
	f:close()
	return assert(load(s, "@" .. file))()
end
function GetDisplayName(args) return texts[args.Text] or args.Text end
function DebugPrint() end
function DebugAssert() end
function GetConfigOptionValue() return false end
