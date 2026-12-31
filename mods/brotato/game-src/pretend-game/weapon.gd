extends "res://item.gd"

var weapon_id = ""
var sets = []
var damage = 1
var upgrades_into = null


func get_weapon_stats_text(_player_index: int) -> String:
	return "[color=#eae2b0]Thump[/color]: [color=#00ff00]%d[/color] [color=#555555]| %d[/color] ([img=20x20]res://items/stats/ranged_damage.png[/img])\n[color=#eae2b0]Rest[/color]: 0.4 s" % [damage + 3, damage]
