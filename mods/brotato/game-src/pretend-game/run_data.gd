extends Node

class Player:
	extends Reference
	var current_character = null
	var current_health = 10
	var current_level = 0
	var current_xp = 0.0
	var gold = 0
	var weapons = []
	var items = []
	var effects = {}
	var active_sets = {}
	var upgrades_taken = []


var players_data = []
var current_wave = 1
var nb_of_waves = 20
var is_endless_run = false
var is_coop_run = false
var wave_in_progress = false


func get_player_gold(p: int) -> int:
	return players_data[p].gold


func get_player_weapons_ref(p: int) -> Array:
	return players_data[p].weapons


func get_player_items(p: int) -> Array:
	return players_data[p].items.duplicate()


func get_player_effects(p: int) -> Dictionary:
	return players_data[p].effects


func get_player_effect(key: int, p: int):
	return players_data[p].effects[key]


func get_player_max_health(p: int) -> int:
	return int(max(1, Utils.get_stat(Keys.generate_hash("stat_max_hp"), p)))


func get_player_current_health(p: int) -> int:
	return players_data[p].current_health if wave_in_progress else get_player_max_health(p)


func get_stat_gain(stat_hash: int, p: int) -> float:
	return 1.0 + players_data[p].effects.get(Keys.generate_hash("gain_" + Keys.hash_to_string[stat_hash]), 0) / 100.0


func get_next_level_xp_needed(p: int) -> float:
	return 100.0 + 10 * players_data[p].current_level


func get_next_wave() -> int:
	return current_wave + 1


func get_nb_item(id_hash: int, p: int) -> int:
	var count = 0
	for item in players_data[p].items:
		if is_instance_valid(item) and item is Resource and item.my_id_hash == id_hash:
			count += 1
	return count


func get_remaining_max_nb_item(item, p: int) -> int:
	return 99999 if item.max_nb == -1 else int(max(0, item.max_nb - get_nb_item(item.my_id_hash, p)))


func has_weapon_slot_available(_weapon, p: int) -> bool:
	return players_data[p].weapons.size() < get_player_effect(Keys.generate_hash("weapon_slot"), p)


func get_combine_candidates(weapon, p: int) -> Array:
	var out = []
	for own in players_data[p].weapons:
		if not is_instance_valid(own):
			continue
		if own != weapon and own.my_id == weapon.my_id:
			out.append(own)
	return out


func can_take_weapon(weapon, p: int) -> bool:
	return has_weapon_slot_available(weapon, p) or not get_combine_candidates(weapon, p).empty()


func count_sets(p: int) -> void:
	var sets = {}
	for weapon in players_data[p].weapons:
		if not is_instance_valid(weapon):
			continue
		for group in weapon.sets:
			sets[group.my_id_hash] = sets.get(group.my_id_hash, 0) + 1
	players_data[p].active_sets = sets
