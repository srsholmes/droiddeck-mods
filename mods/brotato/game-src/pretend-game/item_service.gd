extends Node

var sets = {}
var icons = {}


func picture(path: String) -> Texture:
	if not icons.has(path):
		var texture = ImageTexture.new()
		texture.take_over_path("res://" + path)
		icons[path] = texture
	return icons[path]


func get_stat_small_icon(stat_hash: int):
	var key = Keys.hash_to_string[stat_hash]
	if not key.begins_with("stat_"):
		return null
	return picture("dlcs/dlc_1/stats/curse.png" if key == "stat_curse" else "items/stats/%s.png" % key.trim_prefix("stat_"))


func get_stat_description_text(stat_hash: int, value: int, _player_index: int) -> String:
	if Keys.hash_to_string[stat_hash] == "stat_armor":
		return "A crust of %d keeps out [color=#00ff00]%d[/color] crumbs of trouble, whatever the weather" % [value, value * 2]
	return "What %d of this means" % value


func get_set(set_hash: int):
	return sets.get(set_hash)


func get_item_box_recycling_value(_wave: int, value: int, _player_index: int, _is_weapon: bool = false) -> int:
	return value / 2
