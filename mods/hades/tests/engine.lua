-- A stand-in for the parts of the game's engine and scripts the exporter touches. Written for these tests;
-- nothing here is copied from the game. The scheduler keeps the promise that matters: an error inside a
-- thread is fatal, as it is in the game.
local E = { lines = {}, now = 0, handlers = {}, calls = 0 }
local waiting = {}

local function resume(co, ...)
	local ok, wait = coroutine.resume(co, ...)
	assert(ok, "an error reached the game: " .. tostring(wait))
	if coroutine.status(co) ~= "dead" then waiting[#waiting + 1] = { co = co, at = E.now + wait } end
end

function thread(fn, ...) resume(coroutine.create(fn), ...) end
function waitScreenTime(seconds) coroutine.yield(seconds) end

function E.run(seconds)
	local stop = E.now + seconds
	while E.now < stop do
		E.now = E.now + 1 / 60
		local due = waiting
		waiting = {}
		for _, w in ipairs(due) do
			if w.at < E.now then resume(w.co) else waiting[#waiting + 1] = w end
		end
	end
end

function E.dropThreads() waiting = {} end
function E.waiting() return #waiting end

local function register(kind)
	return function(args)
		local fn = args[#args]
		local name = #args > 1 and args[1] or "*"
		E.handlers[#E.handlers + 1] = { kind = kind, name = name, fn = fn }
	end
end
OnMenuOpened, OnMenuCloseFinished, OnAnyLoad = register("open"), register("close"), register("load")
function E.fire(kind, name)
	for _, h in ipairs(E.handlers) do
		if h.kind == kind and (h.name == "*" or h.name == name) then resume(coroutine.create(h.fn), { name = name }) end
	end
end

E.realPrint = E.realPrint or io.write
-- Long messages come in pieces; the tests see them whole, as HadesDS.exe makes them.
local whole
function E.print(line)
	assert(line:sub(1, 1) == "\n", "a line that does not first end the game's own")
	line = line:sub(2)
	local mark, rest = line:match("^HADESDS([+=])(.*)$")
	if not mark then E.lines[#E.lines + 1] = line return end
	assert(#line <= 4100, "a long piece")
	if mark == "+" then
		whole = (rest:sub(1, 6) == '{"t":"' and "" or assert(whole, "a piece without a beginning")) .. rest
	else
		assert(tonumber(rest) == #whole, "the length does not fit")
		E.lines[#E.lines + 1], whole = "HADESDS:" .. whole, nil
	end
end
print = E.print

function E.take()
	local taken = E.lines
	E.lines = {}
	return taken
end
-- the newest line of a topic since the last take, or nil
function E.newest(topic, lines)
	local found
	for _, line in ipairs(lines or E.lines) do
		if line:find('{"t":"' .. topic .. '"', 1, true) then found = line end
	end
	return found
end

SaveIgnores = {}
return E
