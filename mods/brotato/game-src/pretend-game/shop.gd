extends Control

class ShopItem:
	extends Control
	var item_data
	var value = 1
	var active = true
	var locked = false


class Items:
	extends Control
	var _shop_items = []

	func _can_weapon_be_bought(shop_item) -> bool:
		return RunData.can_take_weapon(shop_item.item_data, 0)


var _focused_shop_item = [null, null, null, null]
var _reroll_price = [0, 0, 0, 0]
var _container = Items.new()


func _get_shop_items_container(_player_index: int):
	return _container


func _ready() -> void:
	add_child(_container)


func put(item, price: int, options: Dictionary = {}) -> void:
	var node = ShopItem.new()
	node.item_data = item
	node.value = price
	node.active = options.get("active", true)
	node.locked = options.get("locked", false)
	_container.add_child(node)
	_container._shop_items.append(node)
	if options.get("focus", false):
		_focused_shop_item[0] = node
