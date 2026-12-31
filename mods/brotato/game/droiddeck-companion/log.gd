extends Reference
# A short log next to the scripts. Lines are kept until save(), which is called in quiet moments only.

const MOST = 300

var path: String
var _lines = []
var _count = 0
var _started = false


func _init(file: String) -> void:
	path = file


func say(line: String) -> void:
	_count += 1
	if _count > MOST:
		return
	var t = OS.get_time()
	_lines.append("%02d:%02d:%02d %s" % [t.hour, t.minute, t.second, line])
	if _count == MOST:
		_lines.append("that is enough lines for one game")


func save() -> void:
	if _lines.empty():
		return
	var file = File.new()
	var fresh = not _started or not file.file_exists(path)
	if file.open(path, File.WRITE if fresh else File.READ_WRITE) != OK:
		_lines.clear()
		return
	_started = true
	file.seek_end()
	for line in _lines:
		file.store_line(line)
	file.close()
	_lines.clear()
