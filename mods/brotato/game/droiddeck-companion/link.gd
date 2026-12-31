extends Reference
# The connection to DroidDeck on this device (127.0.0.1 only). Never waits: the game's own thread does all of this.
# A line that went out half is always finished before anything newer.

const PROTOCOL = 1
const HOST = "127.0.0.1"
const RETRY = 2000
const BEAT = 2000
# At most twice a second for each topic.
const GAP = 500
const LINES_PER_FRAME = 4
const BYTES_PER_FRAME = 32768

var connected = false

var _port: int
var _token: String
var _session: String
var _topics: Array
var _log
var _seq = 0
var _text = {}
var _changed = {}
var _sent_at = {}
var _peer = null
var _since = 0
var _retry_at = 0
var _pending = PoolByteArray()
var _offset = 0
var _beat_at = 0
var _said_waiting = false


# topics: the order for a newcomer, hello first
func _init(port: int, token: String, session: String, topics: Array, logger) -> void:
	_port = port
	_token = token
	_session = session
	_topics = topics
	_log = logger


func publish(topic: String, fields: Dictionary) -> void:
	var body = JSON.print(fields)
	if _text.get(topic) == body:
		return
	_text[topic] = body
	_changed[topic] = true


func step() -> void:
	var now = OS.get_ticks_msec()
	if _peer == null:
		if now >= _retry_at:
			_connect(now)
		return
	var status = _peer.get_status()
	if not connected:
		if status == StreamPeerTCP.STATUS_CONNECTED:
			_welcome()
		elif status != StreamPeerTCP.STATUS_CONNECTING or now - _since > 3000:
			if not _said_waiting:
				_said_waiting = true
				_log.say("nobody listens on port %d yet, trying again every 2 seconds" % _port)
			_drop(now)
			return
		else:
			return
	elif status != StreamPeerTCP.STATUS_CONNECTED:
		_log.say("connection closed")
		_drop(now)
		return
	_send(now)


func _connect(now: int) -> void:
	_peer = StreamPeerTCP.new()
	_since = now
	if _peer.connect_to_host(HOST, _port) != OK:
		_drop(now)


func _welcome() -> void:
	connected = true
	_peer.set_no_delay(true)
	_log.say("connected to DroidDeck")
	_pending = (_token + "\n").to_utf8()
	_offset = 0
	_sent_at.clear()
	for topic in _text:
		_changed[topic] = true


func _drop(now: int) -> void:
	if _peer != null:
		_peer.disconnect_from_host()
	_peer = null
	connected = false
	_pending = PoolByteArray()
	_offset = 0
	_retry_at = now + RETRY


func _send(now: int) -> void:
	# The page never speaks. Looking for its bytes is how we hear that DroidDeck went away.
	var waiting = _peer.get_available_bytes()
	if waiting > 0:
		_peer.get_partial_data(min(waiting, 1024))
	for _i in LINES_PER_FRAME:
		if _pending.size() == 0:
			var line = _next(now)
			if line == "":
				return
			_pending = line.to_utf8()
			_offset = 0
		var end = min(_offset + BYTES_PER_FRAME, _pending.size())
		var result = _peer.put_partial_data(_pending.subarray(_offset, end - 1))
		if result[0] != OK:
			_log.say("connection closed: error %d" % result[0])
			_drop(now)
			return
		_offset += result[1]
		if _offset < _pending.size():
			return
		_pending = PoolByteArray()


func _next(now: int) -> String:
	for topic in _topics:
		if _changed.has(topic) and now - _sent_at.get(topic, -GAP) >= GAP:
			_changed.erase(topic)
			_sent_at[topic] = now
			_beat_at = now
			return _line(topic, _text[topic])
	if now - _beat_at >= BEAT:
		_beat_at = now
		return _line("beat", "{}")
	return ""


func _line(topic: String, body: String) -> String:
	_seq += 1
	var head = '{"t":"%s","v":%d,"session":"%s","seq":%d' % [topic, PROTOCOL, _session, _seq]
	return head + ("}\n" if body == "{}" else "," + body.substr(1) + "\n")
