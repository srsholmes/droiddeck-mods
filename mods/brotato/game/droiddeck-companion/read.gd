extends Reference
# Reads the run of the first player. Each function named after a topic gives back all of that topic, as src/protocol.ts
# describes it. Nothing here writes to the game: it calls only functions that the game's own screens use for showing things.

const Safe = preload("safe.gd")

const P = 0 # the first player
const PLAIN = "items/global/effect.gd" # an effect that adds its value to one number, and does nothing else
const TEXTS_AT_ONCE = 6

# What has to be there before anything is read. The game is updated often, so its shape counts, not its version.
const NEEDED = {
	"RunData": [["players_data", "current_wave", "nb_of_waves"],
		["get_player_gold", "get_player_weapons_ref", "get_player_items", "get_player_effect", "get_player_effects",
		"get_player_current_health", "get_player_max_health", "get_stat_gain", "get_next_level_xp_needed", "get_next_wave"]],
	"Utils": [[], ["get_stat"]],
	"Keys": [[], ["generate_hash"]],
	"ItemService": [[], ["get_stat_small_icon", "get_set"]],
	"ProgressData": [[], []],
}

# The game's own order. Its two extra stats come last, so the others keep their place.
const PRIMARY = ["stat_max_hp", "stat_hp_regeneration", "stat_lifesteal", "stat_percent_damage", "stat_melee_damage",
	"stat_ranged_damage", "stat_elemental_damage", "stat_attack_speed", "stat_crit_chance", "stat_engineering",
	"stat_range", "stat_armor", "stat_dodge", "stat_speed", "stat_luck", "stat_harvesting"]
const EXTRA = { "stat_curse": "is_curse_active", "stat_evolution": "is_evolution_active" }
const CAPS = { "stat_max_hp": "hp_cap", "stat_dodge": "dodge_cap", "stat_speed": "speed_cap", "stat_crit_chance": "crit_chance_cap" }
const NO_CAP = 99999 # the game's "without a limit" is larger than this
const SECONDARY = ["consumable_heal", "heal_when_pickup_gold", "xp_gain", "pickup_range", "items_price", "explosion_damage",
	"explosion_size", "bounce", "piercing", "piercing_damage", "damage_against_bosses", "structure_attack_speed",
	"structure_range", "burning_cooldown_reduction", "burning_spread", "knockback", "chance_double_gold", "item_box_gold",
	"free_rerolls", "trees", "number_of_enemies", "enemy_speed", "enemy_damage", "reroll_price"]
const LABELS = { "heal_when_pickup_gold": "CHANCE_HEAL_ON_GOLD", "number_of_enemies": "PCT_NUMBER_OF_ENEMIES", "enemy_speed": "PCT_ENEMY_SPEED" }
const LESS_IS_BETTER = ["items_price", "enemy_speed", "enemy_damage", "reroll_price"]

var _tree: SceneTree
var _run
var _utils
var _keys
var _items
var _progress
var _weapons
var _hashes = {}
var _infos = {}
var _age = 0 # grows when the player's things change: texts from before are made again
var _texts = {}
var _texts_left = 0
var _build_mark = "" # of the build in _build, "" while texts are missing
var _seen_mark = ""
var _build = {}
var _offers = {}
var _offers_mark = ""
var _offers_until = 0


# Looks the game's nodes up and names what is missing.
func find(tree: SceneTree) -> Array:
	_tree = tree
	var missing = []
	for name in NEEDED:
		var node = tree.root.get_node_or_null(name)
		if node == null:
			missing.append(name)
			continue
		for field in NEEDED[name][0]:
			if not field in node:
				missing.append(name + "." + field)
		for method in NEEDED[name][1]:
			if not node.has_method(method):
				missing.append(name + "." + method)
	_run = tree.root.get_node_or_null("RunData")
	_utils = tree.root.get_node_or_null("Utils")
	_keys = tree.root.get_node_or_null("Keys")
	_items = tree.root.get_node_or_null("ItemService")
	_progress = tree.root.get_node_or_null("ProgressData")
	_weapons = tree.root.get_node_or_null("WeaponService")
	return missing


func version():
	return Safe.words(Safe.prop(_progress, "VERSION"))


# Texts hold live numbers ("materials gained: 40"), so they are made anew in every wave and shop.
func forget_texts() -> void:
	_age += 1
	_texts.clear()
	_offers.clear()
	_build_mark = ""


# ---------------------------------------------------------------------------------------------- where the game is

# "wave", "choice" (level-up or crate), "shop", or "" when no run is on screen
func _phase() -> String:
	if Safe.list(_run.players_data).size() <= P:
		return ""
	var scene = _tree.current_scene
	if Safe.can(scene, "_get_shop_items_container"):
		return "shop"
	if not Safe.has(scene, "_wave_timer"):
		return ""
	return "choice" if _choice(scene) != null or _is_over(scene) else "wave"


# The wave is won and the shop comes next, also while no panel is open: between two of them, or while others still choose.
func _is_over(scene) -> bool:
	if Safe.prop(scene, "_end_wave_timer_timedout") != true:
		return false
	for end in ["_is_wave_failed", "_is_run_lost", "_is_run_won"]:
		if Safe.prop(scene, end) == true:
			return false
	return true


# The panel with a level-up or a crate, while it is open.
func _choice(scene):
	var coop = Safe.prop(_run, "is_coop_run", false) == true
	var ui = Safe.prop(scene, "_coop_upgrades_ui" if coop else "_upgrades_ui")
	if not _shown(ui):
		return null
	var panel = Safe.prop(ui, "_player_container1")
	if _shown(Safe.prop(panel, "_items_container")) or _shown(Safe.prop(panel, "_upgrades_container")):
		return panel
	return null


func _shown(control) -> bool:
	return Safe.ask(control, "is_visible_in_tree") == true


func run() -> Dictionary:
	var phase = _phase()
	if phase == "":
		return { "active": false }
	var player = _run.players_data[P]
	var who = Safe.prop(player, "current_character")
	var fields = {
		"active": true,
		"phase": phase,
		"wave": Safe.whole(_run.get_next_wave() if phase == "shop" else _run.current_wave),
		"waves": Safe.whole(_run.nb_of_waves),
		"left": _seconds_left() if phase == "wave" else null,
		"level": Safe.whole(Safe.prop(player, "current_level")),
		"xp": Safe.whole(Safe.prop(player, "current_xp")),
		"xpNext": Safe.whole(_run.get_next_level_xp_needed(P)),
		"hp": Safe.whole(_run.get_player_current_health(P)),
		"maxHp": Safe.whole(_run.get_player_max_health(P)),
		"materials": Safe.whole(_run.get_player_gold(P)),
	}
	if Safe.prop(_run, "is_endless_run", false) == true:
		fields["endless"] = true
	if Safe.prop(_run, "is_coop_run", false) == true:
		fields["coop"] = true
	var name = Safe.words(Safe.ask(who, "get_name_text"))
	if name != null:
		fields["character"] = Safe.known({ "name": name, "icon": Safe.picture(Safe.prop(who, "icon")) })
	return Safe.known(fields)


func _seconds_left():
	var scene = _tree.current_scene
	var timer = Safe.prop(scene, "_wave_timer")
	if not timer is Timer or timer.is_stopped() or Safe.prop(scene, "_cleaning_up", false) == true:
		return null
	return int(ceil(timer.time_left))


# ---------------------------------------------------------------------------------------------- stats

func stats() -> Dictionary:
	if _phase() == "":
		return { "primary": [], "secondary": [] }
	var primary = []
	for key in _primary_keys():
		primary.append(_primary(key))
	var secondary = []
	for key in SECONDARY:
		var value = _stat(key)
		if value == null:
			continue
		var stat = { "key": key, "name": _label(key), "value": value }
		if key in LESS_IS_BETTER:
			stat["less"] = true
		secondary.append(stat)
	return { "primary": primary, "secondary": secondary }


func _primary_keys() -> Array:
	var keys = PRIMARY.duplicate()
	for key in EXTRA:
		if Safe.ask(_progress, EXTRA[key]) == true:
			keys.append(key)
	return keys


func _primary(key: String) -> Dictionary:
	var value = _stat(key)
	return Safe.known({
		"key": key,
		"name": _label(key),
		"value": value,
		"cap": _cap(key, value),
		"icon": _stat_icon(key),
		"info": _info(key, value),
	})


func _hash(key: String) -> int:
	if not _hashes.has(key):
		_hashes[key] = _keys.generate_hash(key)
	return _hashes[key]


func _exact(key: String):
	if key == "structure_attack_speed" and Safe.can(_weapons, "get_structure_attack_speed"):
		return Safe.number(_weapons.get_structure_attack_speed(P))
	return Safe.number(_utils.get_stat(_hash(key), P))


func _stat(key: String):
	return Safe.whole(_exact(key)) if _effects().has(_hash(key)) else null


func _effects() -> Dictionary:
	return Safe.dict(_run.get_player_effects(P))


# The value of one of the player's effects, or null
func _effect(key: String):
	return _effects().get(_hash(key))


func _is_on(key: String) -> bool:
	var value = Safe.number(_effect(key))
	return value != null and value > 0


# As on the game's own list: the limit for dodge when it is reached or lower than usual, the others when there is one.
func _cap(key: String, value):
	if not CAPS.has(key) or value == null:
		return null
	var cap = Safe.whole(_effect(CAPS[key]))
	if cap == null or cap > NO_CAP or (key == "stat_dodge" and cap >= 60 and value <= cap):
		return null
	return cap


func _label(key: String) -> String:
	return tr(LABELS.get(key, key.to_upper()))


func _stat_icon(key: String):
	return Safe.picture(_items.get_stat_small_icon(_hash(key)))


# The game's own sentence about a stat. Made again when the number or the build changes.
func _info(key: String, value):
	if value == null or not Safe.can(_items, "get_stat_description_text"):
		return null
	var known = _infos.get(key)
	if known == null or known[0] != value or known[2] != _age:
		known = [value, Safe.words(_items.get_stat_description_text(_hash(key), value, P)), _age]
		_infos[key] = known
	return known[1]


# ---------------------------------------------------------------------------------------------- build

func build() -> Dictionary:
	if _phase() == "":
		return { "weapons": [], "sets": [], "items": [] }
	var weapons = Safe.list(_run.get_player_weapons_ref(P))
	var items = Safe.list(_run.get_player_items(P))
	var mark = _mark(weapons, items)
	if mark == _build_mark:
		return _build
	if mark != _seen_mark:
		_seen_mark = mark
		_age += 1
	_texts_left = TEXTS_AT_ONCE
	_build = Safe.known({
		"weapons": _weapon_list(weapons),
		"slots": Safe.whole(_effect("weapon_slot")),
		"sets": _set_list(),
		"items": _item_list(items),
	})
	# Until every text is there, the next turn makes more of them.
	_build_mark = mark if _texts_left >= 0 else ""
	return _build


# Changes when the build does. Cheap enough for every turn: only sizes, the newest item and the weapons are looked at.
func _mark(weapons: Array, items: Array) -> String:
	var mark = str(items.size())
	if not items.empty() and Safe.alive(items.back()):
		mark += " %d" % items.back().get_instance_id()
	for weapon in weapons:
		if Safe.alive(weapon):
			mark += " %d" % weapon.get_instance_id()
	return "%s %s %d" % [mark, _effect("weapon_slot"), Safe.list(Safe.prop(_run.players_data[P], "upgrades_taken")).size()]


func _weapon_list(weapons: Array) -> Array:
	var out = []
	for weapon in weapons:
		var entry = _thing(weapon)
		var sets = []
		for group in Safe.list(Safe.prop(weapon, "sets")):
			sets.append(tr(str(Safe.prop(group, "name", ""))))
		if not sets.empty():
			entry["sets"] = sets
		entry["text"] = _text(weapon)
		out.append(Safe.known(entry))
	return out


# The newest first, equal ones together. The character is an item to the game, but not to the player.
func _item_list(items: Array) -> Array:
	var out = []
	var places = {}
	for i in range(items.size() - 1, -1, -1):
		var item = items[i]
		var id = str(Safe.prop(item, "my_id", ""))
		if id == "" or id.begins_with("character_"):
			continue
		var special = Safe.prop(item, "is_cursed") == true or Safe.prop(item, "is_meca") == true or Safe.prop(item, "is_mutant") == true
		var place = id if not special else "%s %d" % [id, item.get_instance_id()]
		if places.has(place):
			out[places[place]]["count"] += 1
			continue
		places[place] = out.size()
		var entry = _thing(item)
		entry["count"] = 1
		entry["text"] = _text(item)
		out.append(Safe.known(entry))
	return out


# What every item, weapon and upgrade has.
func _thing(item) -> Dictionary:
	var thing = {
		"name": tr(str(Safe.prop(item, "name", ""))),
		"tier": Safe.whole(Safe.prop(item, "tier")),
		"icon": Safe.picture(Safe.prop(item, "icon")),
	}
	for mark in [["is_cursed", "cursed"], ["is_meca", "meca"], ["is_mutant", "mutant"]]:
		if Safe.prop(item, mark[0]) == true:
			thing[mark[1]] = true
	return thing


# The game's full text of an owned item or weapon, null when it is not made yet. A few per turn: some take long. One from
# before the last change stays until its turn comes.
func _text(item):
	if not Safe.alive(item):
		return null
	var id = item.get_instance_id()
	var known = _texts.get(id)
	if known == null or known[1] != _age:
		_texts_left -= 1
		if _texts_left >= 0:
			known = [_full_text(item), _age]
			_texts[id] = known
	return Safe.words(known[0]) if known != null else null


func _full_text(item) -> String:
	var parts = PoolStringArray()
	for part in [Safe.ask(item, "get_weapon_stats_text", [P]), Safe.ask(item, "get_effects_text", [P])]:
		if Safe.words(part) != null:
			parts.append(part)
	return parts.join("\n")


func _set_list() -> Array:
	var have = Safe.dict(Safe.prop(_run.players_data[P], "active_sets"))
	var out = []
	for id in have:
		var group = _items.get_set(id)
		var levels = Safe.list(Safe.prop(group, "set_bonuses"))
		var count = Safe.whole(have[id])
		if levels.empty() or count == null:
			continue
		var entry = { "name": tr(str(Safe.prop(group, "name", ""))), "count": count, "most": levels.size() + 1 }
		if count >= 2:
			entry["now"] = _lines(_level(levels, count))
		if count < levels.size() + 1:
			var next = int(max(2, count + 1))
			entry["next"] = { "count": next, "lines": _lines(_level(levels, next)) }
		out.append(entry)
	return out


# The effects of a set with so many weapons: the first step is two of them, and past the last step nothing is added.
func _level(levels: Array, count: int) -> Array:
	return Safe.list(levels[min(count - 2, levels.size() - 1)]) if count >= 2 else []


func _lines(effects: Array) -> Array:
	var out = []
	for effect in effects:
		var line = Safe.words(Safe.ask(effect, "get_text", [P]))
		if line != null:
			out.append(line)
	return out


# ---------------------------------------------------------------------------------------------- what is on offer

func offers() -> Dictionary:
	var phase = _phase()
	if phase == "shop":
		return _shop(_tree.current_scene)
	var panel = _choice(_tree.current_scene) if phase == "choice" else null
	if panel != null:
		return _level_up_or_crate(panel)
	return { "kind": "none", "list": [] }


func _shop(scene) -> Dictionary:
	var container = scene._get_shop_items_container(P)
	var focus = Safe.at(Safe.prop(scene, "_focused_shop_item"), P)
	var pays_hp = _is_on("hp_shop")
	var out = { "kind": "shop", "list": [] }
	var reroll = Safe.whole(Safe.at(Safe.prop(scene, "_reroll_price"), P))
	if reroll != null:
		out["reroll"] = reroll
	if pays_hp:
		out["paysHp"] = true
	for node in Safe.list(Safe.prop(container, "_shop_items")):
		var item = Safe.prop(node, "item_data")
		if not Safe.alive(item) or Safe.prop(node, "active") != true:
			out["list"].append({ "gone": true })
			continue
		var price = Safe.whole(Safe.prop(node, "value"))
		var offer = _offer(item, price if pays_hp else 0, true)
		if price != null:
			offer["price"] = price
		if Safe.prop(node, "locked") == true:
			offer["locked"] = true
		if focus == node:
			offer["focus"] = true
		out["list"].append(offer)
	return out


func _level_up_or_crate(panel) -> Dictionary:
	var scene = _tree.current_scene
	if _shown(Safe.prop(panel, "_items_container")):
		var item = Safe.prop(panel, "_item_data")
		var crate = { "kind": "crate", "list": [], "more": _more(scene, "_consumables_to_process") }
		var extra = Safe.at(Safe.prop(Safe.prop(scene, "_coop_upgrades_ui" if Safe.prop(_run, "is_coop_run") == true else "_upgrades_ui"), "_extra_items_to_process"), P)
		if crate["more"] != null:
			crate["more"] += Safe.list(extra).size()
		if Safe.alive(item):
			var offer = _offer(item, 0, false)
			var is_weapon = Safe.has(item, "weapon_id")
			var recycle = Safe.whole(Safe.ask(_items, "get_item_box_recycling_value", [_run.current_wave, Safe.prop(item, "value", 1), P, is_weapon]))
			if recycle != null:
				offer["recycle"] = recycle
			crate["list"].append(offer)
		return Safe.known(crate)
	var out = {
		"kind": "level",
		"list": [],
		"level": Safe.whole(Safe.prop(panel, "_level")),
		"reroll": Safe.whole(Safe.prop(panel, "_reroll_price")),
		"more": _more(scene, "_upgrades_to_process"),
	}
	# With several players the engine's own focus stays out of it: each player has one of their own.
	var own_focus = Safe.prop(panel, "focus_emulator")
	for i in range(1, 5):
		var choice = Safe.prop(panel, "_upgrade_ui_%d" % i)
		var upgrade = Safe.prop(choice, "upgrade_data")
		if not _shown(choice) or not Safe.alive(upgrade):
			continue
		var offer = _offer(upgrade, 0, false)
		var button = Safe.prop(choice, "button")
		if Safe.alive(button) and (Safe.prop(own_focus, "focused_control") == button if Safe.alive(own_focus) else Safe.ask(button, "has_focus") == true):
			offer["focus"] = true
		out["list"].append(offer)
	return Safe.known(out)


# How many level-ups or crates are left, with the one on screen: the game has taken that one out of its list.
func _more(scene, name: String):
	var all = Safe.at(Safe.prop(scene, name), P)
	return all.size() + 1 if typeof(all) == TYPE_ARRAY else null


# One item, weapon or upgrade, and what taking it does. `hp` is the price when the player pays with max HP.
# Kept while the player's things stay the same, and for a few seconds at most.
func _offer(item, hp, in_shop: bool) -> Dictionary:
	var now = OS.get_ticks_msec()
	var mark = _mark(Safe.list(_run.get_player_weapons_ref(P)), Safe.list(_run.get_player_items(P)))
	if mark != _offers_mark or now > _offers_until:
		_offers.clear()
		_offers_mark = mark
		_offers_until = now + 3000
	var key = [item.get_instance_id(), hp, in_shop]
	if not _offers.has(key):
		_offers[key] = _describe(item, hp, in_shop)
	return _offers[key].duplicate()


func _describe(item, hp, in_shop: bool) -> Dictionary:
	var offer = _thing(item)
	var effects = Safe.list(Safe.prop(item, "effects"))
	var added = {}
	var texts = []
	if Safe.has(item, "weapon_id"):
		offer["weapon"] = true
		offer["stats"] = Safe.words(Safe.ask(item, "get_weapon_stats_text", [P]))
		var pair = _has_pair(item)
		if pair:
			offer["pair"] = true
		if Safe.ask(_run, "has_weapon_slot_available", [item, P]) == true:
			offer["room"] = "slot"
			_split(effects, added, texts, 1)
			offer["sets"] = _sets_after(item, added, texts)
			_per_weapon(item, added)
		else:
			offer["room"] = "combines" if pair else "none"
			# Two become one, or it cannot be taken: the sets stay as they are.
			texts = _lines(effects)
	else:
		var copies = _copies(item) if in_shop else 1
		_split(effects, added, texts, copies)
		if copies > 1:
			offer["copies"] = copies
		var id = Safe.words(Safe.prop(item, "my_id"))
		if id != null and id.begins_with("item_"):
			offer["owned"] = Safe.whole(Safe.ask(_run, "get_nb_item", [Safe.prop(item, "my_id_hash"), P]))
			var most = Safe.whole(Safe.prop(item, "max_nb"))
			if most != null and most > 0:
				offer["most"] = most
				# What it turned into later counts as well.
				var left = Safe.whole(Safe.ask(_run, "get_remaining_max_nb_item", [item, P]))
				if left != null and offer["owned"] != null:
					offer["owned"] = int(max(offer["owned"], most - left))
	if hp != null and hp > 0:
		added["stat_max_hp"] = added.get("stat_max_hp", 0) - hp
	offer["changes"] = _changes(added)
	texts.append_array(_without_change(effects, added))
	offer["text"] = PoolStringArray(texts).join("\n") if not texts.empty() else null
	return Safe.known(offer)


# Another weapon of the player that this one can be combined with. The game's own search is not used: for one character it
# draws a random number.
func _has_pair(weapon) -> bool:
	var highest = Safe.whole(_effect("max_weapon_tier"))
	var tier = Safe.whole(Safe.prop(weapon, "tier"))
	if Safe.prop(weapon, "upgrades_into") == null or _is_on("lock_current_weapons") or (highest != null and tier != null and tier >= highest):
		return false
	for own in Safe.list(_run.get_player_weapons_ref(P)):
		if Safe.alive(own) and own != weapon and Safe.prop(own, "my_id") == Safe.prop(weapon, "my_id"):
			var kinds = [_kind(own), _kind(weapon)]
			if kinds[0] == kinds[1] or "" in kinds:
				return true
	return false


func _kind(weapon) -> String:
	for kind in ["is_cursed", "is_meca", "is_mutant"]:
		if Safe.prop(weapon, kind) == true:
			return kind
	return ""


# Some characters and items give something for each weapon, each different one, or each of the highest or lowest tier.
func _per_weapon(weapon, added: Dictionary) -> void:
	var tier = Safe.whole(Safe.prop(weapon, "tier"))
	var lists = ["additional_weapon_effects"]
	if tier != null and tier >= 3:
		lists.append("tier_iv_weapon_effects")
	if tier != null and tier <= 0:
		lists.append("tier_i_weapon_effects")
	var is_new = true
	for own in Safe.list(_run.get_player_weapons_ref(P)):
		if Safe.prop(own, "weapon_id") == Safe.prop(weapon, "weapon_id"):
			is_new = false
	if is_new:
		lists.append("unique_weapon_effects")
	for list in lists:
		for pair in Safe.list(_effect(list)):
			for key in PRIMARY + EXTRA.keys() + SECONDARY:
				var value = Safe.number(Safe.at(pair, 1))
				if value != null and Safe.at(pair, 0) == _hash(key):
					added[key] = added.get(key, 0) + value


# A character may gain nothing from a stat. The game's words then say what the item would do, so the card is not empty.
func _without_change(effects: Array, added: Dictionary) -> Array:
	var out = []
	for effect in effects:
		var key = str(Safe.prop(effect, "key", "")).to_lower()
		if added.has(key) and _is_number(effect, key) and _changes({ key: added[key] }).empty():
			out.append_array(_lines([effect]))
	return out


# Some characters get an item more than once.
func _copies(item) -> int:
	var left = Safe.whole(Safe.ask(_run, "get_remaining_max_nb_item", [item, P])) if Safe.has(item, "max_nb") else null
	if left == null or Safe.has(item, "upgrade_id"):
		return 1
	var copies = 1
	for effect in Safe.list(_effect("duplicate_item")):
		var more = Safe.whole(Safe.at(effect, 1))
		if more != null:
			copies = int(max(1, min(copies + more, left)))
	return copies


# Effects that add to a number the page lists go to `added`; for all others the game's own words count.
func _split(effects: Array, added: Dictionary, texts: Array, times: int) -> void:
	for effect in effects:
		var key = str(Safe.prop(effect, "key", "")).to_lower()
		var value = Safe.number(Safe.ask(effect, "get_applied_value", [P]))
		if value != null and _is_number(effect, key) and _effects().has(_hash(key)):
			added[key] = added.get(key, 0) + value * times
		else:
			texts.append_array(_lines([effect]))


# Adds to a stat that is shown as a number. One off the game's main list has no picture, and its bare name says little:
# when the game has a sentence for it ("... chance to ..."), that is shown instead.
func _is_number(effect, key: String) -> bool:
	if not _adds(effect):
		return false
	return key in PRIMARY or key in EXTRA or (key in SECONDARY and Safe.words(Safe.prop(effect, "text_key")) == null)


func _adds(effect) -> bool:
	var script = effect.get_script()
	return Safe.prop(effect, "storage_method") == 0 and str(Safe.prop(script, "resource_path", "")).ends_with(PLAIN)


func _changes(added: Dictionary) -> Array:
	var out = []
	for key in PRIMARY + EXTRA.keys() + SECONDARY:
		if not added.has(key) or added[key] == 0:
			continue
		var now = _exact(key)
		var gain = Safe.number(_run.get_stat_gain(_hash(key), P))
		if now == null or gain == null:
			continue
		var change = { "key": key, "name": _label(key), "now": int(now), "after": int(now + added[key] * gain) }
		if change.now == change.after:
			continue
		if key in LESS_IS_BETTER:
			change["less"] = true
		# The page may show a picture in place of the name, so only what every player knows by its picture has one.
		var icon = null if key in SECONDARY else _stat_icon(key)
		if icon != null:
			change["icon"] = icon
		out.append(change)
	return out


# The sets of a weapon that gets a slot of its own: how many before and after, and what the new step brings.
func _sets_after(weapon, added: Dictionary, texts: Array) -> Array:
	var have = Safe.dict(Safe.prop(_run.players_data[P], "active_sets"))
	var bonus = Safe.whole(_effect("weapon_set_bonus"))
	bonus = bonus if bonus != null and bonus > 0 else 0
	var after = {}
	var own = []
	for group in Safe.list(Safe.prop(weapon, "sets")):
		var id = Safe.prop(group, "my_id_hash")
		var count = Safe.whole(have.get(id, bonus))
		if count == null:
			continue
		own.append(id)
		after[id] = count + 1
	if _is_on("all_weapons_count_for_sets"):
		for id in have.keys() + own:
			after[id] = Safe.list(_run.get_player_weapons_ref(P)).size() + 1 + bonus
	var out = []
	for id in after:
		var group = _items.get_set(id)
		var levels = Safe.list(Safe.prop(group, "set_bonuses"))
		if levels.empty():
			continue
		var before = Safe.whole(have.get(id, 0))
		if before == null:
			continue
		var old = _level(levels, before)
		var new = _level(levels, after[id])
		out.append({ "name": tr(str(Safe.prop(group, "name", ""))), "now": before, "after": after[id], "most": levels.size() + 1 })
		if old == new:
			continue
		_split(old, added, [], -1)
		_split(new, added, texts, 1)
	return out
