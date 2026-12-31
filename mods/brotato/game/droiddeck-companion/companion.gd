extends Node
# DroidDeck's companion for Brotato. It only reads. Every part of the reading may fail without the others noticing:
# three failures in a row turn that part off, and the game never hears of it.

const VERSION = "0.1.0"
const PORT = 27494
const FOLDER = "res://droiddeck-companion/"
const TOPICS = ["hello", "status", "run", "offers", "stats", "build"]
const SLOW = 3000 # microseconds

# part: [every so many ms in a wave, and out of one]
const PACE = { "run": [250, 250], "offers": [500, 200], "stats": [500, 400], "build": [1500, 300] }

var _link
var _read
var _log
var _due = {}
var _failed = {}
var _off = []
var _slowest = {}
var _stage = "starting"
var _phase = ""


func _ready() -> void:
	set_process(false)
	var token = OS.get_environment("DROIDDECK_COMPANION_TOKEN")
	if token == "":
		return # not started by DroidDeck: nobody to talk to
	pause_mode = PAUSE_MODE_PROCESS
	var port = int(OS.get_environment("DROIDDECK_COMPANION_PORT"))
	_log = load(FOLDER + "log.gd").new(OS.get_executable_path().get_base_dir().plus_file("droiddeck-companion/companion.log"))
	_log.say("companion %s" % VERSION)
	var session = "%x-%x" % [OS.get_unix_time(), OS.get_ticks_usec()]
	_link = load(FOLDER + "link.gd").new(port if port > 0 else PORT, token, session, TOPICS, _log)
	_read = load(FOLDER + "read.gd").new()
	_link.publish("hello", { "exporter": VERSION })
	_say_status()
	set_process(true)


func _process(_delta: float) -> void:
	_link.step()
	if _stage == "unsupported":
		_log.save()
		return
	if _stage == "starting":
		_start()
		return
	var now = OS.get_ticks_msec()
	var part = _next_part(now)
	if part != "":
		_do(part, now)


# The game's own nodes are all there by the first frame.
func _start() -> void:
	var missing = _read.find(get_tree())
	var game = _read.version()
	_log.say("game %s" % (game if game != null else "of unknown version"))
	if game != null:
		_link.publish("hello", { "exporter": VERSION, "game": game })
	if missing.empty():
		_stage = "menu"
	else:
		_stage = "unsupported"
		_log.say("this version of the game is not known, nothing is read. Missing: %s" % PoolStringArray(missing).join(", "))
	_say_status()
	_log.save()


# One part a frame, the one that waits longest.
func _next_part(now: int) -> String:
	var best = ""
	var longest = -1
	for part in PACE:
		if part in _off:
			continue
		var late = now - _due.get(part, 0)
		if late > longest:
			longest = late
			best = part
	return best


func _do(part: String, now: int) -> void:
	_due[part] = now + PACE[part][0 if _phase == "wave" else 1]
	var before = OS.get_ticks_usec()
	var fields = _read.call(part)
	_time(part, OS.get_ticks_usec() - before)
	# A function that hit an error gives nothing back.
	if typeof(fields) != TYPE_DICTIONARY:
		_failed[part] = _failed.get(part, 0) + 1
		_log.say("reading %s failed" % part)
		if _failed[part] >= 3:
			_off.append(part)
			_log.say("%s is off for the rest of this game" % part)
			_say_status()
		return
	_failed[part] = 0
	_link.publish(part, fields)
	if part == "run":
		_follow(fields.get("phase", ""))
		if _phase != "wave":
			_log.save()


func _follow(phase: String) -> void:
	if phase == _phase:
		return
	_phase = phase
	_read.forget_texts()
	_due.clear()
	_stage = "menu" if phase == "" else "playing"
	_say_status()


func _say_status() -> void:
	var fields = { "stage": _stage }
	if not _off.empty():
		fields["off"] = _off
	_link.publish("status", fields)


func _time(part: String, took: int) -> void:
	if took > SLOW and took > _slowest.get(part, 0) * 1.25:
		_slowest[part] = took
		_log.say("slowest %s so far: %.1f ms (%s)" % [part, took / 1000.0, _phase if _phase != "" else "menu"])


func _exit_tree() -> void:
	if _log != null:
		_log.save()
