extends Reference
# Every look at one of the game's objects goes through here. GDScript has no try/catch, and a call on something that is
# not there can end a release build of the engine. So: look first, and null when it is not there.

static func alive(o) -> bool:
	return typeof(o) == TYPE_OBJECT and is_instance_valid(o)


static func has(o, name: String) -> bool:
	return alive(o) and name in o


static func prop(o, name: String, otherwise = null):
	return o.get(name) if has(o, name) else otherwise


static func can(o, method: String) -> bool:
	return alive(o) and o.has_method(method)


static func ask(o, method: String, args: Array = []):
	return o.callv(method, args) if can(o, method) else null


# A whole number as the game shows it (cut off, not rounded), or null.
static func whole(value):
	var n = number(value)
	return null if n == null else int(n)


static func number(value):
	if typeof(value) == TYPE_INT:
		return value
	if typeof(value) != TYPE_REAL or is_nan(value) or is_inf(value) or abs(value) > 1e15:
		return null
	return value


# A text with something in it, or null.
static func words(value):
	return value if typeof(value) == TYPE_STRING and value != "" else null


static func list(value) -> Array:
	return value if typeof(value) == TYPE_ARRAY else []


static func dict(value) -> Dictionary:
	return value if typeof(value) == TYPE_DICTIONARY else {}


# element i of a list, or null
static func at(value, i: int):
	var all = list(value)
	return all[i] if i >= 0 and i < all.size() else null


# Leaves out what is unknown: the page never gets null, 0 or "" for "don't know".
static func known(fields: Dictionary) -> Dictionary:
	var out = {}
	for key in fields:
		if fields[key] != null:
			out[key] = fields[key]
	return out


# The file a picture was made from, without res://. The page reads it from the player's own copy of the game.
static func picture(texture):
	var path = words(prop(texture, "resource_path"))
	return path.trim_prefix("res://") if path != null and path.begins_with("res://") and not "::" in path else null
