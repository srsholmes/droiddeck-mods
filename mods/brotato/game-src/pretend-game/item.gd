extends Resource

var my_id = ""
var my_id_hash = 0
var name = ""
var tier = 0
var value = 1
var icon = null
var effects = []
var max_nb = -1
var is_cursed = false
var is_meca = false
var is_mutant = false


func get_name_text() -> String:
	return tr(name)


func get_effects_text(player_index: int) -> String:
	var lines = PoolStringArray()
	for effect in effects:
		if not is_instance_valid(effect):
			continue # only in "odd", where our scripts are on trial and not this
		lines.append(effect.get_text(player_index))
	return lines.join("\n")
