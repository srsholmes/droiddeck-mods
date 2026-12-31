extends Node


func get_stat(stat_hash: int, player_index: int) -> float:
	return RunData.get_player_effect(stat_hash, player_index) * RunData.get_stat_gain(stat_hash, player_index)
