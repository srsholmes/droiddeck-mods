-- The connection to DroidDeck on this device (127.0.0.1 only). Never waits: the game's own thread does all of this.
-- A line that went out half is always finished before anything newer.

local M = {}

local PROTOCOL = 1
local HOST = "127.0.0.1"
local RETRY, BEAT = 2, 2

local floor, concat, sort = math.floor, table.concat, table.sort

---------------------------------------------------------------------------------------------------
-- JSON. M.list{} marks a list, so that an empty one stays a list. What cannot be written is left out.

local LIST = {}
function M.list(t) return setmetatable(t or {}, LIST) end

local escapes = { ['"'] = '\\"', ["\\"] = "\\\\", ["\n"] = "\\n", ["\r"] = "\\r", ["\t"] = "\\t" }
local function quote(s)
	return '"' .. s:gsub('[%c"\\]', function(c) return escapes[c] or string.format("\\u%04x", c:byte()) end) .. '"'
end

local function encode(v)
	local kind = type(v)
	if kind == "string" then return quote(v) end
	if kind == "boolean" then return tostring(v) end
	if kind == "number" then
		if v ~= v or v == math.huge or v == -math.huge then return nil end
		if v == floor(v) and v > -1e15 and v < 1e15 then return string.format("%d", v) end
		return (string.format(math.abs(v) < 1e15 and "%.10g" or "%.17g", v):gsub(",", "."))
	end
	if kind ~= "table" then return nil end
	local out = {}
	if getmetatable(v) == LIST then
		for i = 1, #v do out[#out + 1] = encode(v[i]) end
		return "[" .. concat(out, ",") .. "]"
	end
	local keys = {}
	for k in pairs(v) do keys[#keys + 1] = k end
	sort(keys) -- the same state is the same text, and is not sent twice
	for _, k in ipairs(keys) do
		local text = encode(v[k])
		if text then out[#out + 1] = quote(k) .. ":" .. text end
	end
	return "{" .. concat(out, ",") .. "}"
end
M.encode = encode

---------------------------------------------------------------------------------------------------

-- options: port, token, topics (the order for a newcomer, hello first), log, clock, socket, session (new at every start)
function M.new(options)
	local socket, now, log = options.socket, options.clock, options.log
	local self = { connected = false }
	local session, seq = options.session, 0
	local text, changed = {}, {}
	local conn, trying, since, retry_at = nil, nil, 0, 0
	local pending, offset, beat_at = nil, 0, 0
	local said_waiting = false

	local function line(topic, body)
		seq = seq + 1
		return '{"t":"' .. topic .. '","v":' .. PROTOCOL .. ',"session":"' .. session .. '","seq":' .. seq
			.. (body == "{}" and "}" or "," .. body:sub(2)) .. "\n"
	end

	function self.publish(topic, body)
		local json = encode(body)
		if text[topic] == json then return end
		text[topic], changed[topic] = json, true
	end

	-- Closes now and tries again later.
	function self.drop(why)
		local sock = conn or trying
		if conn then log("connection closed: " .. tostring(why)) end
		if sock then pcall(sock.close, sock) end
		conn, trying, pending, offset, self.connected = nil, nil, nil, 0, false
		retry_at = now() + RETRY
	end

	local function connected()
		conn, trying, self.connected = trying, nil, true
		pcall(conn.setoption, conn, "tcp-nodelay", true)
		log("connected to DroidDeck")
		pending, offset = options.token .. "\n", 0
		for topic in pairs(text) do changed[topic] = true end
	end

	local function connect(t)
		if not trying then
			if t < retry_at then return end
			local sock = socket.tcp()
			if not sock then retry_at = t + 5; return end
			sock:settimeout(0)
			trying, since = sock, t
			if sock:connect(HOST, options.port) then connected() end
			return
		end
		local _, writable = socket.select(nil, { trying }, 0)
		if writable and writable[1] and trying:getpeername() then return connected() end
		if writable and writable[1] or t - since > 3 then
			if not said_waiting then
				said_waiting = true
				log("nobody listens on port " .. options.port .. " yet, trying again every " .. RETRY .. " seconds")
			end
			self.drop("no answer")
		end
	end

	local function next_line(t)
		for _, topic in ipairs(options.topics) do
			if changed[topic] then
				changed[topic], beat_at = nil, t
				return line(topic, text[topic])
			end
		end
		if t - beat_at >= BEAT then
			beat_at = t
			return line("beat", "{}")
		end
	end

	function self.step()
		local t = now()
		if not conn then return connect(t) end
		for _ = 1, 8 do -- a bounded amount per frame
			if not pending then pending, offset = next_line(t), 0 end
			if not pending then break end
			local last, err, partial = conn:send(pending, offset + 1)
			offset = last or partial or offset
			if offset >= #pending then
				pending = nil
			elseif err == "timeout" then
				break
			elseif not last then
				return self.drop(err)
			end
		end
		-- The page never speaks. Reading is how we hear that DroidDeck went away.
		local _, err = conn:receive(256)
		if err == "closed" then self.drop("DroidDeck went away") end
	end

	return self
end

return M
