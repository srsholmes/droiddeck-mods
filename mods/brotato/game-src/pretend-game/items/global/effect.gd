extends Resource
# Adds its value to one number of the player.

var key = ""
var text_key = ""
var value = 0
var storage_method = 0


func get_applied_value(_player_index: int):
	return value


func get_text(_player_index: int, _colored: bool = true) -> String:
	var color = "00ff00" if value > 0 else "ff0000"
	var number = "[color=#%s]%s%d[/color]" % [color, "+" if value > 0 else "", value]
	return tr(text_key).replace("{0}", number) if text_key != "" else number + " " + tr(key.to_upper())
