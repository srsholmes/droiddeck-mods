extends Control
# Plays one situation: PRETEND=<name>. Every name, number and sentence is made up. Only the keys of the stats and the files
# of their icons are the game's, because the scripts and the page look things up by them; things without an icon of their
# own borrow one.

const NAMES = {
	"STAT_MAX_HP": "Stuffing", "STAT_HP_REGENERATION": "Slow Mending", "STAT_LIFESTEAL": "% Nibbling",
	"STAT_PERCENT_DAMAGE": "% Oomph", "STAT_MELEE_DAMAGE": "Whacking", "STAT_RANGED_DAMAGE": "Throwing",
	"STAT_ELEMENTAL_DAMAGE": "Weather Power", "STAT_ATTACK_SPEED": "% Hurry", "STAT_CRIT_CHANCE": "% Jackpots",
	"STAT_ENGINEERING": "Tinkering", "STAT_RANGE": "Arm Length", "STAT_ARMOR": "Crust", "STAT_DODGE": "% Wriggling",
	"STAT_SPEED": "% Legwork", "STAT_LUCK": "Fortune", "STAT_HARVESTING": "Gathering", "STAT_CURSE": "Gloom",
	"STAT_EVOLUTION": "Sprouting", "CONSUMABLE_HEAL": "Snack Value", "CHANCE_HEAL_ON_GOLD": "% Tasty Coins",
	"XP_GAIN": "% Quick Study", "PICKUP_RANGE": "% Magnet", "ITEMS_PRICE": "% Shelf Prices",
	"EXPLOSION_DAMAGE": "% Boom", "EXPLOSION_SIZE": "% Boom Width", "BOUNCE": "Ricochets",
	"PIERCING": "Skewering", "PIERCING_DAMAGE": "% Skewer Strength", "DAMAGE_AGAINST_BOSSES": "% Giant Slaying",
	"STRUCTURE_ATTACK_SPEED": "% Gadget Hurry", "STRUCTURE_RANGE": "Gadget Reach",
	"BURNING_COOLDOWN_REDUCTION": "% Ember Hurry", "BURNING_SPREAD": "Ember Jumps", "KNOCKBACK": "Shoving",
	"CHANCE_DOUBLE_GOLD": "% Twin Coins", "ITEM_BOX_GOLD": "Coins per Box", "FREE_REROLLS": "Gift Shuffles",
	"TREES": "Shrubs", "PCT_NUMBER_OF_ENEMIES": "% Visitors", "PCT_ENEMY_SPEED": "% Visitor Legwork", "ENEMY_DAMAGE": "% Visitor Oomph",
	"REROLL_PRICE": "% Shuffle Price", "TEXT_SKEWER": "What you throw goes on through {0} visitor",
	"TEXT_ECHO": "{0} of all visitors that leave ring a bell, and the sound shoves one of the others. A bigger Fortune makes it louder.",
	"TEXT_CRUMBS": "{0} of the coins you pocket leave a crumb that mends 1 Stuffing",
	"TEXT_GUEST": "{0} surprise guest arrives tomorrow",
	"TEXT_TOOLS": "{0} % Oomph from each finished point of Tinkering",
}
const VALUES = { "stat_max_hp": 31, "stat_hp_regeneration": 5, "stat_lifesteal": 3, "stat_percent_damage": 21, "stat_ranged_damage": 9,
	"stat_elemental_damage": -1, "stat_attack_speed": 28, "stat_crit_chance": 12, "stat_range": 52, "stat_armor": 3, "stat_dodge": 8,
	"stat_speed": 7, "stat_luck": 15, "stat_harvesting": 22, "pickup_range": 30, "knockback": 1, "piercing": 1, "xp_gain": 5,
	"items_price": -5, "number_of_enemies": 5, "weapon_slot": 6, "dodge_cap": 60, "max_weapon_tier": 3 }
const WHISK = ["Whisk", "ranged_damage", ["Kitchen"]]
const LADLE = ["Ladle", "attack_speed", ["Kitchen"]]
const TEAPOT = ["Teapot", "hp_regeneration", ["Allotment", "Kitchen"]]
const RAKE = ["Rake", "melee_damage", ["Shed"]]
const SETS = { "Kitchen": ["stat_range", 13], "Allotment": ["stat_hp_regeneration", 2], "Shed": ["stat_crit_chance", 4], "Attic": ["stat_dodge", 7] }

var me


func _ready() -> void:
	call_deferred("_play", OS.get_environment("PRETEND"))


func _play(name: String) -> void:
	var translation = Translation.new()
	translation.locale = "en"
	for key in NAMES:
		translation.add_message(key, NAMES[key])
	TranslationServer.add_translation(translation)
	TranslationServer.set_locale("en")
	if name == "unknown-game-version":
		RunData.queue_free()
		return
	call("_" + name.replace("-", "_"))


# ---------------------------------------------------------------------------------------------- what a run is made of

func _run(values: Dictionary = {}) -> void:
	me = RunData.Player.new()
	for key in PoolStringArray(VALUES.keys() + values.keys()):
		me.effects[_id(key)] = values.get(key, VALUES.get(key, 0))
	for key in NAMES:
		if not me.effects.has(_id(key.to_lower())):
			me.effects[_id(key.to_lower())] = 0
	for key in ["heal_when_pickup_gold", "number_of_enemies", "enemy_speed", "speed_cap", "hp_cap", "crit_chance_cap", "hp_shop"]:
		if not me.effects.has(_id(key)):
			me.effects[_id(key)] = 999999 if key.ends_with("cap") else 0
	me.current_character = _item("Uncle Spud", 0, "character_uncle_spud", [], "harvesting")
	me.current_health = 21
	me.current_level = 9
	me.current_xp = 87.5
	me.gold = 97
	RunData.players_data = [me]
	RunData.current_wave = 7
	me.items = [me.current_character]
	for one in [["Egg Timer", 0, "egg_timer", [["stat_attack_speed", 8], ["stat_luck", -3]], 3, "attack_speed"], ["Long Spoon", 0, "long_spoon", [["stat_range", 17]], 2, "range"],
			["Pie Tin", 0, "pie_tin", [["stat_armor", 2], ["stat_harvesting", -4]], 1, "armor"], ["Tea Towel", 0, "tea_towel", [["stat_hp_regeneration", 2], ["stat_melee_damage", -1]], 1, "hp_regeneration"],
			["Lost Button", 0, "lost_button", [["stat_luck", 9], ["stat_speed", -1]], 1, "luck"], ["Paper Crown", 1, "paper_crown", [["stat_max_hp", 4], ["stat_dodge", 2], ["stat_range", -11]], 1, "max_hp"],
			["Clothes Peg", 1, "clothes_peg", [["stat_ranged_damage", 3], ["stat_harvesting", 6], ["stat_speed", -5]], 2, "ranged_damage"],
			["Knitting Needle", 2, "knitting_needle", [["piercing", 1, "TEXT_SKEWER"], ["stat_max_hp", -6]], 1, "crit_chance"]]:
		var item = _item(one[0], one[1], "item_" + one[2], one[3], one[5])
		for _i in one[4]:
			me.items.append(item)
	for one in [[WHISK, 2], [WHISK, 1], [LADLE, 1], [TEAPOT, 0], [RAKE, 0]]:
		me.weapons.append(_weapon(one[0], one[1]))
	RunData.count_sets(0)


func _id(key: String) -> int:
	return Keys.generate_hash(key)


# [key, value], and a text when it is not the usual one; [key, value, text, true] is more than adding
func _effects(list: Array) -> Array:
	var out = []
	for one in list:
		var effect = load("res://items/global/%seffect.gd" % ("other_" if one.size() > 3 else "")).new()
		effect.key = one[0]
		effect.value = one[1]
		effect.text_key = one[2] if one.size() > 2 else ""
		out.append(effect)
	return out


func _fill(thing, name: String, tier: int, id: String, effects: Array):
	thing.name = name
	thing.tier = tier
	thing.my_id = id
	thing.my_id_hash = _id(id)
	thing.effects = _effects(effects)
	return thing


# `icon`: the stat whose picture it borrows
func _item(name: String, tier: int, id: String, effects: Array, icon: String = "luck"):
	var item = _fill(load("res://item.gd").new(), name, tier, id, effects)
	item.icon = ItemService.picture("items/stats/%s.png" % icon)
	return item


func _upgrade(name: String, tier: int, picture: String, effects: Array):
	var upgrade = _fill(load("res://upgrade.gd").new(), name, tier, "upgrade_" + name, effects)
	upgrade.icon = ItemService.picture("items/stats/%s.png" % picture)
	return upgrade


func _weapon(kind: Array, tier: int, effects: Array = []):
	var weapon = _fill(load("res://weapon.gd").new(), kind[0], tier, "weapon_%s_%d" % [kind[0], tier + 1], effects)
	weapon.weapon_id = "weapon_" + kind[0]
	weapon.icon = ItemService.picture("items/stats/%s.png" % kind[1])
	weapon.damage = 11 + 5 * tier
	weapon.upgrades_into = tier + 1 if tier < 3 else null # another weapon in the game, only looked at for being there
	for name in kind[2]:
		weapon.sets.append(_group(name))
	return weapon


func _group(name: String):
	var id = _id("set_" + name)
	if not ItemService.sets.has(id):
		var group = load("res://set.gd").new()
		group.my_id_hash = id
		group.name = name
		for i in range(1, 6):
			group.set_bonuses.append(_effects([[SETS[name][0], SETS[name][1] * i]]))
		ItemService.sets[id] = group
	return ItemService.sets[id]


func _show(file: String) -> Node:
	var scene = load("res://%s.gd" % file).new()
	get_tree().root.add_child(scene)
	get_tree().current_scene = scene
	return scene


# ---------------------------------------------------------------------------------------------- situations

func _between_runs() -> void:
	pass


func _wave() -> void:
	_run()
	RunData.current_wave = 8
	RunData.wave_in_progress = true
	var timer = _show("fight")._wave_timer
	timer.start(34)
	timer.paused = true


func _dlc_stats() -> void:
	ProgressData.extra_stats = true
	_run({ "stat_curse": 17, "stat_evolution": -23, "stat_dodge": 71, "stat_max_hp": 118, "stat_melee_damage": -13, "hp_cap": 150, "enemy_damage": 10 })
	RunData.current_wave = 23
	RunData.is_endless_run = true
	RunData.is_coop_run = true
	RunData.wave_in_progress = true
	me.gold = 12480
	me.current_level = 31
	me.current_health = 9
	var timer = _show("fight")._wave_timer
	timer.start(9)
	timer.paused = true


func _shop() -> void:
	_run()
	var shop = _show("shop")
	shop._reroll_price[0] = 9
	shop.put(_item("Jam Jar", 1, "item_jam_jar", [["stat_ranged_damage", 4], ["stat_attack_speed", 7], ["stat_harvesting", -9]], "harvesting"), 64)
	shop.put(_weapon(WHISK, 2), 91, { "focus": true })
	shop.put(_item("Oven Glove", 1, "item_oven_glove", [["stat_armor", 1], ["stat_melee_damage", 3], ["stat_attack_speed", -8]], "armor"), 47, { "locked": true })
	shop.put(_item("Garden Gnome", 2, "item_garden_gnome", [["stat_luck", 14], ["stat_harvesting", 9], ["stat_crit_chance", -3]]), 108)


# Everything that makes a card special
func _shop_special() -> void:
	_run({ "gain_stat_luck": 50 })
	me.weapons.append(_weapon(RAKE, 1))
	RunData.count_sets(0)
	var shop = _show("shop")
	shop.put(_weapon(LADLE, 1), 43, { "focus": true })
	shop.put(_weapon(TEAPOT, 3, [["stat_max_hp", 3, "TEXT_TOOLS", true]]), 206)
	var bell = _item("Doorbell", 1, "item_doorbell", [["stat_luck", 18, "TEXT_ECHO", true], ["stat_luck", 12]])
	bell.is_cursed = true
	shop.put(bell, 52)
	shop.put(_item("Empty Box", 1, "item_empty_box", []), 0, { "active": false })


# Stats off the main list: with a sentence of the game, beside a normal stat and alone, and with a name only
func _shop_sentences() -> void:
	_run()
	var shop = _show("shop")
	var jar = _item("Tip Jar", 0, "item_tip_jar", [["heal_when_pickup_gold", 9, "TEXT_CRUMBS"], ["stat_ranged_damage", -2]], "harvesting")
	jar.max_nb = 12
	shop.put(jar, 34)
	shop.put(_item("Bread Bin", 1, "item_bread_bin", [["heal_when_pickup_gold", 14, "TEXT_CRUMBS"]], "max_hp"), 45, { "focus": true, "locked": true })
	shop.put(_item("Door Mat", 0, "item_door_mat", [["stat_armor", 2], ["stat_speed", -3]], "armor"), 29)
	shop.put(_item("Tool Belt", 2, "item_tool_belt", [["structure_attack_speed", 9], ["xp_gain", -6]], "engineering"), 72)


# A character that pays with max HP and gets items twice
func _shop_pays_hp() -> void:
	_run()
	me.effects[_id("hp_shop")] = 1
	me.effects[_id("duplicate_item")] = [[_id("item_egg_timer"), 1]]
	me.gold = 0
	var shop = _show("shop")
	var kite = _item("Kite", 0, "item_kite", [["stat_max_hp", 1], ["stat_speed", 6], ["number_of_enemies", 7]], "speed")
	kite.max_nb = 4
	shop.put(kite, 3)
	shop.put(_item("Opera Glasses", 3, "item_opera_glasses", [["stat_crit_chance", 11], ["stat_range", 38], ["stat_max_hp", -5], ["stat_dodge", -2]], "crit_chance"), 9, { "focus": true })
	shop.put(_item("Hot Water Bottle", 2, "item_hot_water_bottle", [["stat_elemental_damage", 6], ["stat_hp_regeneration", 3], ["number_of_enemies", -8], ["stat_luck", -7], ["enemy_speed", 4]], "elemental_damage"), 6)
	shop.put(_item("Toothpick", 0, "item_toothpick", [["piercing", 1, "TEXT_SKEWER"], ["piercing_damage", -12], ["stat_ranged_damage", -2], ["knockback", -4]], "ranged_damage"), 2)


# Rules of some characters: something for each weapon, a stat that never grows, and weapons that cannot be combined
func _shop_rules() -> void:
	_run({ "gain_stat_dodge": -100, "unique_weapon_effects": [[_id("stat_attack_speed"), 16]], "additional_weapon_effects": [[_id("stat_percent_damage"), -4]],
		"tier_iv_weapon_effects": [[_id("stat_max_hp"), 9]], "weapon_slot": 9 })
	me.weapons.append(_weapon(RAKE, 3))
	RunData.count_sets(0)
	var shop = _show("shop")
	shop.put(_weapon(RAKE, 3), 120)
	shop.put(_weapon(["Candlesnuffer", "elemental_damage", ["Attic"]], 0), 12500)
	shop.put(_item("Bed Sheet", 0, "item_bed_sheet", [["stat_dodge", 4]], "dodge"), 23)
	shop.put(_weapon(RAKE, 0), 15)


# The wave is over, and nothing is open yet.
func _wave_over() -> void:
	_run()
	_show("fight")._end_wave_timer_timedout = true


func _shop_empty() -> void:
	_run()
	me.gold = 4
	var shop = _show("shop")
	shop._reroll_price[0] = 9
	for _i in 4:
		shop.put(_item("Empty Box", 1, "item_empty_box", []), 25, { "active": false })


func _level_up() -> void:
	_run()
	var scene = _show("fight")
	_four_upgrades(scene, scene._upgrades_ui).grab_focus()


func _level_up_two_players() -> void:
	_run()
	RunData.is_coop_run = true
	var scene = _show("fight")
	scene._coop_upgrades_ui._player_container1.focus_emulator.focused_control = _four_upgrades(scene, scene._coop_upgrades_ui)


# Gives back the button of the third.
func _four_upgrades(scene, ui) -> Button:
	me.current_level = 11
	scene._end_wave_timer_timedout = true
	scene._upgrades_to_process[0] = [11] # the one on screen is out of the list already
	ui.show()
	var panel = ui._player_container1
	panel._upgrades_container.show()
	panel._level = 10
	panel._reroll_price = 7
	var list = [_upgrade("Second Helping", 0, "max_hp", [["stat_max_hp", 4]]), _upgrade("Early Night", 1, "hp_regeneration", [["stat_hp_regeneration", 6]]),
		_upgrade("Push-Ups", 0, "melee_damage", [["stat_melee_damage", 3]]), _upgrade("Good Hunch", 2, "crit_chance", [["stat_crit_chance", 8]])]
	for i in 4:
		var choice = panel.get("_upgrade_ui_%d" % (i + 1))
		choice.upgrade_data = list[i]
		choice.show()
	return panel._upgrade_ui_3.button


# The player has an item that doubles what is bought. What is found stays one.
func _crate() -> void:
	_run()
	me.effects[_id("duplicate_item")] = [[_id("item_egg_timer"), 1]]
	_open_crate(_item("Opera Glasses", 3, "item_opera_glasses", [["stat_crit_chance", 11], ["stat_range", 38], ["stat_max_hp", -5], ["stat_dodge", -2]], "crit_chance"), 88)


func _crate_weapon() -> void:
	_run()
	_open_crate(_weapon(TEAPOT, 0, [["stat_hp_regeneration", 1]]), 15)


func _open_crate(thing, value: int) -> void:
	thing.value = value
	var scene = _show("fight")
	scene._end_wave_timer_timedout = true
	scene._upgrades_ui.show()
	var panel = scene._upgrades_ui._player_container1
	panel._items_container.show()
	panel._item_data = thing


# A long run: many items, two extra slots, texts that come one after the other
func _long_build() -> void:
	_run({ "weapon_slot": 8 })
	for i in 60:
		var number = 1 + i % 9
		me.items.append(_item("Item %d" % i, i % 4, "item_%d" % i, [["stat_luck", number], ["stat_speed", -1]]))
	var cursed = _item("Clothes Peg", 1, "item_clothes_peg", [["stat_ranged_damage", 5], ["stat_harvesting", 9], ["stat_speed", -5]], "ranged_damage")
	cursed.is_cursed = true
	me.items.append(cursed)
	me.weapons.append(_weapon(RAKE, 3))
	RunData.count_sets(0)
	_show("shop")


# Things a game should never have. Nothing may crash, and what cannot be read is left out.
func _odd() -> void:
	_run({ "stat_luck": NAN, "stat_armor": INF, "weapon_slot": NAN, "hp_shop": "yes" })
	me.current_character = null
	me.current_xp = NAN
	var gone = Node.new()
	var bare = _item("Bare", 0, "item_bare", [])
	bare.icon = null
	bare.tier = null
	bare.effects = [null, gone, _effects([["stat_speed", 1]])[0]]
	me.items = [null, gone, bare, 7]
	me.weapons = [null, gone]
	me.active_sets = { 12345: 3, _id("set_Kitchen"): null, _id("set_Shed"): "many" }
	gone.free()
	var shop = _show("shop")
	shop._focused_shop_item = null
	shop.put(null, 4)
	shop.put(bare, 5)
	shop.put(_weapon(RAKE, 1), 20)
	shop._container._shop_items.append(null)


# The shop, with a reader whose offers() gives nothing back: play.ts puts that in. The other parts go on.
func _part_stops() -> void:
	_run()
	_show("shop").put(_weapon(RAKE, 1), 20)
