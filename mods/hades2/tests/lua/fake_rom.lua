-- Stands in for Hell2Modding: `rom.game`, a log, a frame callback and a socket that only takes part of each line.
local send = ...
CLOCK, FRAMES, LOGS, OPEN = 1000, {}, {}, true
ACCEPT = 700 -- bytes taken per send call
BUDGET = nil -- bytes still taken in all; nil: no limit
local client = {}
client.__index = client
function client:settimeout() end
function client:setoption() end
function client:close() self.dead = true end
function client:connect() return nil, "timeout" end
function client:getpeername() if OPEN then return "127.0.0.1", 27452 end end
INBOX = "" -- what the page has said and nobody has read yet
function client:receive(n)
	if not OPEN then return nil, "closed", "" end
	local got = INBOX:sub(1, n)
	INBOX = INBOX:sub(n + 1)
	if #got == n then return got end
	return nil, "timeout", got
end
function client:send(s, i)
	if not OPEN then return nil, "closed", i - 1 end
	local last = math.min(#s, i + math.min(ACCEPT, BUDGET or ACCEPT) - 1)
	if BUDGET then BUDGET = BUDGET - (last - i + 1) end
	send(s:sub(i, last))
	if last < #s then return nil, "timeout", last end
	return last
end
local function log(...) LOGS[#LOGS + 1] = table.concat({ ... }, " ") end
rom = {
	game = _G,
	log = { info = log, warning = function(...) log("WARNING", ...) end },
	gui = { add_always_draw_imgui = function(f) FRAMES[#FRAMES + 1] = f end },
	socket = {
		gettime = function() return CLOCK end,
		tcp = function() return setmetatable({}, client) end,
		select = function(_, w) return {}, OPEN and w or {} end,
	},
}
function os.getenv(k) return k == "DROIDDECK_COMPANION_TOKEN" and "test-token" or nil end
function frames(seconds) for _ = 1, math.floor(seconds * 60) do CLOCK = CLOCK + 1 / 60; for _, f in ipairs(FRAMES) do f() end end end
_PLUGIN = _PLUGIN or { plugins_mod_folder_path = "/nowhere/Ship/ReturnOfModding/plugins/HadesDS-Companion" }
