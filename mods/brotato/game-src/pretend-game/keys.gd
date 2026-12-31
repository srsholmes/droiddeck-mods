extends Node

var hash_to_string = {}


func generate_hash(text: String) -> int:
	var number = text.hash()
	hash_to_string[number] = text
	return number
