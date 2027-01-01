extends Node

class Choice:
	extends Control
	var upgrade_data
	var button = Button.new()

	func _init() -> void:
		add_child(button)


class Panel_:
	extends Control
	var _items_container = Control.new()
	var _upgrades_container = Control.new()
	var _item_data = null
	var _level = 0
	var _reroll_price = 0
	var _upgrade_ui_1 = Choice.new()
	var _upgrade_ui_2 = Choice.new()
	var _upgrade_ui_3 = Choice.new()
	var _upgrade_ui_4 = Choice.new()

	func _init() -> void:
		add_child(_items_container)
		add_child(_upgrades_container)
		for choice in [_upgrade_ui_1, _upgrade_ui_2, _upgrade_ui_3, _upgrade_ui_4]:
			_upgrades_container.add_child(choice)
			choice.hide()
		_items_container.hide()
		_upgrades_container.hide()


class Upgrades:
	extends Control
	var _player_container1
	var _extra_items_to_process = [[], [], [], []]

	func _init(panel = Panel_.new()) -> void:
		_player_container1 = panel
		add_child(_player_container1)


class FocusEmulator_:
	extends Node2D
	var focused_control = null


# The panel of one of several players
class CoopPanel:
	extends Panel_
	var focus_emulator = FocusEmulator_.new()

	func _init() -> void:
		add_child(focus_emulator)


var _wave_timer = Timer.new()
var _cleaning_up = false
var _end_wave_timer_timedout = false
var _is_wave_failed = false
var _is_run_lost = false
var _is_run_won = false
var _upgrades_ui = Upgrades.new()
var _coop_upgrades_ui = Upgrades.new(CoopPanel.new())
var _upgrades_to_process = [[], [], [], []]
var _consumables_to_process = [[], [], [], []]


func _ready() -> void:
	add_child(_wave_timer)
	add_child(_upgrades_ui)
	add_child(_coop_upgrades_ui)
	_upgrades_ui.hide()
	_coop_upgrades_ui.hide()
