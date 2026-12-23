extends Control
## Read-only host presentation. No combat resolver, RNG, rewards, storage or audio.
signal summary_changed(text: String)
const Arena = preload("res://battle/arena.tscn")
const PassiveFx = preload("res://battle/passive_fx.gd")
const TacticalFx = preload("res://live/tactical_fx.gd")
const MICHELE_BRUNO_MANIFEST := "res://assets/illustrated-cast/michele-bruno.json"
const ANTONIO_MANIFEST := "res://assets/illustrated-cast/antonio.json"
const MARCO_MANIFEST := "res://assets/illustrated-cast/marco.json"
const PLAYABLE_FIGHTERS := [
	"Ugo e Cesarini",
	"Michele Castaldo",
	"Antonio Marino",
	"Michele e Bruno",
	"Marco Manna",
	"Bruno Silvati",
	"Ugo Verola",
	"Umberto Cesarini",
	"Marco e Bruno",
	"Michele e Antonio",
	"Antonio e Bruno",
	"Michele e Ugo",
]
const PVE_ENEMIES := ["Matteo Iazzetta","Mario Postongino","Avversario di prova"]
## Fighters and enemies stream on demand from packs/<id>.pck. Maps, fonts and scripts stay in index.pck.
## Bespoke duo packs (ugo, michele_bruno) probe BOTH bodies so a split solo pack never falsely satisfies a duo pack.
const PACK_PROBES := {
	"michele": ["res://assets/battle/michele-original/base-idle.png"],
	"ugo": ["res://assets/illustrated-duo/ugo-idle.png", "res://assets/illustrated-duo/cesarini-idle.png"],
	"ugo_solo": ["res://assets/illustrated-duo/ugo-idle.png"],
	"cesarini_solo": ["res://assets/illustrated-duo/cesarini-idle.png"],
	"antonio": ["res://assets/illustrated-cast/antonio/antonio-idle.png"],
	"michele_bruno": ["res://assets/illustrated-cast/michele-bruno/michele-idle.png", "res://assets/illustrated-cast/michele-bruno/bruno-idle.png"],
	"bruno_solo": ["res://assets/illustrated-cast/michele-bruno/bruno-idle.png"],
	"marco": ["res://assets/illustrated-cast/marco/marco-pasta-idle.png"],
	"mario": ["res://assets/illustrated-cast/mario-idle.png"],
	"matteo": ["res://assets/illustrated-cast/matteo-idle.png"],
	"dummy": ["res://assets/illustrated-cast/dummy/dummy-idle.png"],
}
## Maps fighter keys and pack IDs for introspection / backward compatibility.
const FIGHTER_PACKS := {
	"michele_base": {"id": "michele", "probe": "res://assets/battle/michele-original/base-idle.png"},
	"michele_ss3": {"id": "michele", "probe": "res://assets/battle/michele-original/base-idle.png"},
	"ugo": {"id": "ugo_solo", "probe": "res://assets/illustrated-duo/ugo-idle.png"},
	"cesarini": {"id": "cesarini_solo", "probe": "res://assets/illustrated-duo/cesarini-idle.png"},
	"antonio": {"id": "antonio", "probe": "res://assets/illustrated-cast/antonio/antonio-idle.png"},
	"duo_michele": {"id": "michele_bruno", "probe": "res://assets/illustrated-cast/michele-bruno/michele-idle.png"},
	"duo_bruno": {"id": "bruno_solo", "probe": "res://assets/illustrated-cast/michele-bruno/bruno-idle.png"},
	"marco_pasta": {"id": "marco", "probe": "res://assets/illustrated-cast/marco/marco-pasta-idle.png"},
	"marco_rage": {"id": "marco", "probe": "res://assets/illustrated-cast/marco/marco-rage-idle.png"},
	"mario": {"id": "mario", "probe": "res://assets/illustrated-cast/mario-idle.png"},
	"matteo": {"id": "matteo", "probe": "res://assets/illustrated-cast/matteo-idle.png"},
	"dummy": {"id": "dummy", "probe": "res://assets/illustrated-cast/dummy/dummy-idle.png"},
}
const ELEMENT_ACCENTS := {
	"caos": Color("dc2626"),
	"brezza": Color("10b981"),
	"estro": Color("f59e0b"),
	"assoluto": Color("fbbf24"),
}
const VALID_ARCHETYPES := [
	"strike_light",
	"strike_heavy",
	"multi_slash",
	"ranged_burst",
	"stance_aura",
	"guard_barrier",
	"support_pulse",
	"debuff_hex",
	"ultimate_overdrive",
]
const STATIONARY_ARCHETYPES := [
	"ranged_burst",
	"stance_aura",
	"guard_barrier",
	"support_pulse",
	"debuff_hex",
]
const VALID_MOVE_SLOTS := ["attack_1", "attack_2", "stance", "support", "ultimate"]
const CAM_TRAUMA_DECAY := 2.4
const CAM_MAX_OFFSET := Vector2(18.0, 11.0)
var safe_insets := Vector4.ZERO
var session := ""
var snapshot: Dictionary = {}
var fighters: Dictionary = {}
var _arena: Control
var _meta: Dictionary
var _badge: Label
var _title: Label
var _seen: Dictionary = {}
var _revision := -1
var _now := 0.0
var _hidden := false
var _host_paused := false
var _hit_stop_id := 0
var _hit_stop_active := false
var _hit_stop_seen: Dictionary = {}
var _cam_trauma := 0.0
var _cam_shake_t := 0.0
var _trauma_seen: Dictionary = {}
var _attack: Dictionary = {}
var _ranged_shots: Array = []
var _pose_cues: Dictionary = {}
var _homes: Dictionary = {}
var _window
var _callback
var _listener
var _outcome := ""
var _player_key := ""
var _enemy_key := ""
var _player_card := ""
var _enemy_card := ""
var _player_profile_id := ""
var _enemy_profile_id := ""
var _aura: Sprite2D
var _blast: Sprite2D
var _beam: Sprite2D
var _beam_tail: Sprite2D
var _beam_cap_atlas: AtlasTexture
var _beam_shaft_atlas: AtlasTexture
var _effect_textures: Dictionary = {}
var _founder_cue: Dictionary = {}
var _duo_fx: Node2D
var _motion_fx: Node2D
var _tactical_fx: Node2D
var _response_seen: Dictionary = {}
var _canine: Node2D
var _passive_fx: Node2D
var _pot_projectile: Sprite2D
var _pot_texture: Texture2D
var _pot_texture_path := ""
var _marco_ko_at: Dictionary = {}
var _loaded_packs: Dictionary = {}
var _prepared_packs: Dictionary = {}
var _loading_pack := ""
var _pack_queue: Array[String] = []
var _pack_batch_total := 0
var _pack_batch_done := 0
var _pending_packet: Dictionary = {}
var _pack_http: HTTPRequest
var _pack_loader_override: Callable
var _simulate_cold_web := false

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	_arena = Arena.instantiate()
	add_child(_arena)
	fighters = {"player":_arena.get_node("Player"),"enemy":_arena.get_node("Enemy")}
	_aura = _effect_sprite(0)
	_aura.offset = -Vector2(256,256)
	_arena.move_child(_aura,_arena.get_node("Player").get_index())
	_blast = _effect_sprite(2)
	_beam = _effect_sprite(2)
	_beam_tail = _effect_sprite(2)
	_title = _label(40)
	_badge = _label(26)
	_duo_fx = preload("res://live/duo_fx.gd").new()
	_duo_fx.z_index = 4
	_arena.add_child(_duo_fx)
	_motion_fx = preload("res://live/motion_fx.gd").new()
	_arena.add_child(_motion_fx)
	_arena.move_child(_motion_fx,_arena.get_node("Player").get_index())
	_tactical_fx = TacticalFx.new()
	_tactical_fx.z_index = 4
	_arena.add_child(_tactical_fx)
	_passive_fx = PassiveFx.new()
	_passive_fx.z_index = 4
	_arena.add_child(_passive_fx)
	_pot_projectile = Sprite2D.new()
	_pot_projectile.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_pot_projectile.centered = true
	_pot_projectile.z_index = 4
	_pot_projectile.hide()
	_arena.add_child(_pot_projectile)
	# Local/headless runs already contain every pack: prepare them at once, exactly like the full bundle.
	# The web build ships only index.pck, so probes fail there and fighters/enemies stream in on demand.
	for pack_id in PACK_PROBES:
		if _pack_probes_present(pack_id):
			_loaded_packs[pack_id] = true
			_prepare_pack(pack_id)
	if _prepared_packs.get("matteo",false):
		fighters.enemy.configure(_meta.fighters.matteo)
		_enemy_key = "matteo"
		_enemy_card = "Matteo Iazzetta"
		_enemy_profile_id = "Matteo Iazzetta|matteo|"
	if _prepared_packs.get("ugo",false):
		fighters.player.configure(_meta.fighters.ugo)
		fighters.player.add_partner(_meta.fighters.cesarini)
		_player_key = "ugo"
		_player_card = "Ugo e Cesarini"
		_player_profile_id = "Ugo e Cesarini|ugo|cesarini"
	layout_for_size(get_viewport_rect().size)
	_arena.hide()
	if OS.has_feature("web"):
		session = str(JavaScriptBridge.eval("decodeURIComponent(location.hash.slice(1))"))
		_window = JavaScriptBridge.get_interface("window")
		_callback = JavaScriptBridge.create_callback(_message)
		JavaScriptBridge.eval("window.__installLiveBattle=function(callback){const listener=e=>{if(e.source===parent&&e.origin===location.origin)callback(e)};addEventListener('message',listener);return listener}")
		_listener = _window.__installLiveBattle(_callback)
		JavaScriptBridge.eval("parent.postMessage({protocol:1,type:'ready',session:"+JSON.stringify(session)+"},location.origin)")

func _ensure_michele_effect(effect_name: String) -> bool:
	if _effect_textures.has(effect_name): return true
	if not _meta.effects.has(effect_name): return false
	var info: Dictionary = _meta.effects[effect_name]
	var texture: Texture2D = load(info.texture)
	if texture == null: return false
	var textures: Array = []
	for frame in info.frames:
		var atlas := AtlasTexture.new()
		atlas.atlas = texture
		atlas.region = Rect2(frame.region[0],frame.region[1],frame.region[2],frame.region[3])
		textures.append(atlas)
	_effect_textures[effect_name] = textures
	if effect_name == "ki_blast" and info.has("origin"):
		var origin: Array = info.origin
		_blast.offset = -Vector2(origin[0],origin[1])
	return true

func _ensure_michele_effects() -> void:
	for effect_name in ["transformation_aura","ki_blast","kamehameha"]:
		_ensure_michele_effect(effect_name)

func _ensure_marco_pot() -> bool:
	if _pot_texture != null: return true
	if _pot_texture_path.is_empty(): return false
	_pot_texture = load(_pot_texture_path)
	if _pot_texture == null: return false
	_pot_projectile.texture = _pot_texture
	return true

## Evict fighter-specific heavy textures (Michele 72 MB effects, Antonio 18.75 MB canine, Marco pot)
## as soon as neither side uses that fighter so multi-match mobile sessions never leak VRAM.
func _evict_unused_side_assets() -> void:
	var has_michele := _player_card == "Michele Castaldo" or _enemy_card == "Michele Castaldo"
	if not has_michele and not _effect_textures.is_empty():
		_effect_textures.clear()
		_aura.texture = null
		_blast.texture = null
		_beam.texture = null
		_beam_tail.texture = null
	if _player_card != "Antonio Marino" and _canine != null:
		_canine.clear_textures()
		_arena.remove_child(_canine)
		_canine.queue_free()
		_canine = null
	var has_marco := _player_card == "Marco Manna" or _enemy_card == "Marco Manna"
	if not has_marco and _pot_texture != null:
		_pot_projectile.texture = null
		_pot_texture = null

func _read_manifest(path: String) -> Dictionary:
	if not FileAccess.file_exists(path): return {}
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(path))
	return parsed if parsed is Dictionary else {}

func _pack_probes_present(pack_id: String) -> bool:
	if _simulate_cold_web: return false
	var probes: Array = PACK_PROBES.get(pack_id, [])
	if probes.is_empty(): return false
	for probe in probes:
		if not ResourceLoader.exists(probe): return false
	return true

## Merge a pack's manifests only after its files are mounted. Idempotent and presentation-only.
func _prepare_pack(pack_id: String) -> bool:
	if _prepared_packs.get(pack_id,false): return true
	match pack_id:
		"michele":
			if not FileAccess.file_exists("res://assets/battle/michele-original/manifest.json"): return false
			preload("res://battle/illustrated_michele.gd").apply_to(_meta)
			if _meta.effects.has("ki_blast") and _meta.effects.ki_blast.has("origin"):
				var origin: Array = _meta.effects.ki_blast.origin
				_blast.offset = -Vector2(origin[0],origin[1])
		"ugo":
			if not FileAccess.file_exists("res://assets/illustrated-duo/manifest.json"): return false
			preload("res://battle/illustrated_duo.gd").apply_to(_meta)
			_loaded_packs["ugo_solo"] = true
			_loaded_packs["cesarini_solo"] = true
			_prepared_packs["ugo_solo"] = true
			_prepared_packs["cesarini_solo"] = true
		"ugo_solo":
			if not preload("res://battle/illustrated_duo.gd").apply_member(_meta, "ugo"): return false
		"cesarini_solo":
			if not preload("res://battle/illustrated_duo.gd").apply_member(_meta, "cesarini"): return false
		"antonio":
			var antonio := _read_manifest(ANTONIO_MANIFEST)
			if not antonio.get("fighters") is Dictionary: return false
			_meta.fighters.merge(antonio.fighters)
		"michele_bruno":
			var duo := _read_manifest(MICHELE_BRUNO_MANIFEST)
			if not duo.get("fighters") is Dictionary: return false
			for member in ["michele","bruno"]:
				if duo.fighters.get(member) is Dictionary:
					_meta.fighters["duo_"+member] = duo.fighters[member]
			_loaded_packs["bruno_solo"] = true
			_prepared_packs["bruno_solo"] = true
		"bruno_solo":
			var duo_b := _read_manifest(MICHELE_BRUNO_MANIFEST)
			if not duo_b.get("fighters") is Dictionary or not duo_b.fighters.get("bruno") is Dictionary: return false
			_meta.fighters["duo_bruno"] = duo_b.fighters["bruno"]
		"marco":
			var marco := _read_manifest(MARCO_MANIFEST)
			if not marco.get("fighters") is Dictionary: return false
			_meta.fighters.merge(marco.fighters)
			if marco.get("effects") is Dictionary and marco.effects.has("marco_empty_pot"):
				_pot_texture_path = str(marco.effects.marco_empty_pot.texture)
		"mario":
			if not preload("res://battle/illustrated_cast.gd").apply_member(_meta, "mario"): return false
		"matteo":
			if not preload("res://battle/illustrated_cast.gd").apply_member(_meta, "matteo"): return false
		"dummy":
			if not preload("res://battle/illustrated_cast.gd").apply_member(_meta, "dummy"): return false
		_:
			return false
	_prepared_packs[pack_id] = true
	return true

## Data-driven recipe mapping each playable card / PvE enemy to its lead body, optional partner body, and required packs.
func _fighter_recipe(fighter_name: String, form: String = "base") -> Dictionary:
	match fighter_name:
		"Michele Castaldo":
			return {"lead":"michele_ss3" if form == "ssj3" else "michele_base","partner":"","partner_name":"","packs":["michele"],"extra":[]}
		"Marco Manna":
			return {"lead":"marco_rage" if form == "rage" else "marco_pasta","partner":"","partner_name":"","packs":["marco"],"extra":["marco_pasta","marco_rage"]}
		"Ugo e Cesarini":
			return {"lead":"ugo","partner":"cesarini","partner_name":"Cesarini","packs":["ugo"],"extra":[]}
		"Antonio Marino":
			return {"lead":"antonio","partner":"","partner_name":"","packs":["antonio"],"extra":["antonio_dog"]}
		"Michele e Bruno":
			return {"lead":"duo_michele","partner":"duo_bruno","partner_name":"Bruno","packs":["michele_bruno"],"extra":[]}
		"Bruno Silvati":
			return {"lead":"duo_bruno","partner":"","partner_name":"","packs":["bruno_solo"],"extra":[]}
		"Ugo Verola":
			return {"lead":"ugo","partner":"","partner_name":"","packs":["ugo_solo"],"extra":[]}
		"Umberto Cesarini":
			return {"lead":"cesarini","partner":"","partner_name":"","packs":["cesarini_solo"],"extra":[]}
		"Marco e Bruno":
			return {"lead":"marco_pasta","partner":"duo_bruno","partner_name":"Bruno","packs":["marco","bruno_solo"],"extra":[]}
		"Michele e Antonio":
			return {"lead":"michele_base","partner":"antonio","partner_name":"Antonio","packs":["michele","antonio"],"extra":[]}
		"Antonio e Bruno":
			return {"lead":"antonio","partner":"duo_bruno","partner_name":"Bruno","packs":["antonio","bruno_solo"],"extra":[]}
		"Michele e Ugo":
			return {"lead":"michele_base","partner":"ugo","partner_name":"Ugo","packs":["michele","ugo_solo"],"extra":[]}
		"Mario Postongino":
			return {"lead":"mario","partner":"","partner_name":"","packs":["mario"],"extra":[]}
		"Matteo Iazzetta":
			return {"lead":"matteo","partner":"","partner_name":"","packs":["matteo"],"extra":[]}
		"Avversario di prova":
			return {"lead":"dummy","partner":"","partner_name":"","packs":["dummy"],"extra":[]}
		_:
			return {}

func _fighter_key_for(fighter_name: String, form: String = "base") -> String:
	var recipe := _fighter_recipe(fighter_name, form)
	return str(recipe.get("lead", ""))

func _has_fighter_assets(fighter_name: String, fighter_key: String) -> bool:
	var recipe := _fighter_recipe(fighter_name, "ssj3" if fighter_key == "michele_ss3" else "rage" if fighter_key == "marco_rage" else "base")
	if recipe.is_empty() or not _meta.fighters.has(fighter_key): return false
	var partner_key: String = recipe.get("partner", "")
	if not partner_key.is_empty() and not _meta.fighters.has(partner_key): return false
	for extra_key in recipe.get("extra", []):
		if not _meta.fighters.has(extra_key): return false
	return true

func _pack_ready_by_id(pack_id: String) -> bool:
	if pack_id.is_empty() or not PACK_PROBES.has(pack_id): return true
	if _prepared_packs.get(pack_id, false): return true
	if not _loaded_packs.get(pack_id, false):
		if not _pack_probes_present(pack_id): return false
		_loaded_packs[pack_id] = true
	return _prepare_pack(pack_id)

func _pack_ready(fighter_key: String) -> bool:
	if not FIGHTER_PACKS.has(fighter_key): return true
	return _pack_ready_by_id(FIGHTER_PACKS[fighter_key].id)

func _missing_packs_for_match(player_name: String, player_form: String, enemy_name: String, enemy_form: String) -> Array[String]:
	var missing: Array[String] = []
	var seen: Dictionary = {}
	for recipe in [_fighter_recipe(player_name, player_form), _fighter_recipe(enemy_name, enemy_form)]:
		for pack_id in recipe.get("packs", []):
			var pid := str(pack_id)
			if seen.has(pid): continue
			seen[pid] = true
			if not _pack_ready_by_id(pid):
				missing.append(pid)
	return missing

func _enqueue_packs(pack_ids: Array[String], packet: Dictionary) -> void:
	_pending_packet = packet.duplicate(true)
	var s: Dictionary = packet.snapshot
	var stage: Dictionary = s.get("scene",{"zoneId":"foresta","isBoss":false})
	if _arena.show_scene(stage.zoneId,stage.isBoss,"normal"):
		layout_for_size(get_viewport_rect().size)
	fighters.player.hide()
	fighters.enemy.hide()
	_arena.show()
	var added := 0
	for pack_id in pack_ids:
		if pack_id.is_empty() or _prepared_packs.get(pack_id, false): continue
		if pack_id == _loading_pack or pack_id in _pack_queue: continue
		_pack_queue.append(pack_id)
		added += 1
	if _loading_pack.is_empty():
		_pack_batch_done = 0
		_pack_batch_total = _pack_queue.size()
	else:
		_pack_batch_total += added
	_update_pack_badge()
	if _loading_pack.is_empty():
		_pump_pack_queue()

func _update_pack_badge() -> void:
	if _pack_batch_total > 1:
		var current := mini(_pack_batch_done + 1, _pack_batch_total)
		_badge.text = "CARICAMENTO COMBATTENTI (%d/%d)…" % [current, _pack_batch_total]
	else:
		_badge.text = "CARICAMENTO COMBATTENTE…"

func _pump_pack_queue() -> void:
	while not _pack_queue.is_empty():
		var next_id: String = _pack_queue.pop_front()
		if _pack_ready_by_id(next_id):
			_pack_batch_done += 1
			continue
		_loading_pack = next_id
		_update_pack_badge()
		if _pack_loader_override.is_valid():
			_pack_loader_override.call(next_id)
			return
		if not OS.has_feature("web"):
			_notify_pack_error()
			return
		if _pack_http == null:
			_pack_http = HTTPRequest.new()
			_pack_http.download_chunk_size = 4194304
			_pack_http.request_completed.connect(_on_pack_loaded)
			add_child(_pack_http)
		var url := str(JavaScriptBridge.eval("new URL('packs/' + " + JSON.stringify(next_id) + " + '.pck', window.__BATTLE_2D_ASSET_BASE__ || location.href).href"))
		if _pack_http.request(url) != OK:
			_loading_pack = ""
			_notify_pack_error()
		return
	_pack_batch_total = 0
	_pack_batch_done = 0
	if not _pending_packet.is_empty():
		var pending := _pending_packet
		_pending_packet = {}
		if not accept_packet(pending): _notify_pack_error()

func _complete_pack_load(pack_id: String) -> void:
	if _loading_pack == pack_id:
		_loading_pack = ""
	_loaded_packs[pack_id] = true
	if not _prepare_pack(pack_id):
		_notify_pack_error()
		return
	_pack_batch_done += 1
	_pump_pack_queue()

func _on_pack_loaded(result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	var pack_id := _loading_pack
	_loading_pack = ""
	if pack_id.is_empty() or result != HTTPRequest.RESULT_SUCCESS or response_code != 200 or body.is_empty():
		_notify_pack_error()
		return
	var local_path := "user://%s.pck" % pack_id
	var f := FileAccess.open(local_path, FileAccess.WRITE)
	if f == null:
		_notify_pack_error()
		return
	f.store_buffer(body)
	f.close()
	if not ProjectSettings.load_resource_pack(local_path, false):
		_notify_pack_error()
		return
	_complete_pack_load(pack_id)

func _notify_pack_error() -> void:
	_loading_pack = ""
	_pack_queue.clear()
	_pack_batch_total = 0
	_pack_batch_done = 0
	_pending_packet = {}
	_badge.text = ""
	if OS.has_feature("web"):
		JavaScriptBridge.eval("parent.postMessage({protocol:1,type:'error',session:"+JSON.stringify(session)+"},location.origin)")

func _effect_sprite(layer: int) -> Sprite2D:
	var effect := Sprite2D.new()
	effect.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	effect.centered = false
	effect.offset = Vector2(-100,-90)
	effect.z_index = layer
	effect.hide()
	_arena.add_child(effect)
	return effect

func _label(font_size: int) -> Label:
	var label := Label.new()
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_font_override("font",load("res://assets/battle/fonts/Anton-Regular.ttf"))
	label.add_theme_font_size_override("font_size",font_size)
	label.add_theme_color_override("font_color",Color("ffe5a1"))
	label.add_theme_color_override("font_shadow_color",Color.BLACK)
	label.add_theme_constant_override("shadow_offset_x",2)
	label.add_theme_constant_override("shadow_offset_y",2)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_arena.add_child(label)
	return label

func _message(args: Array) -> void:
	var event = args[0]
	if str(event.origin) != str(_window.location.origin) or not bool(JavaScriptBridge.eval("window.parent !== window")): return
	# The JavaScript listener above compares actual parent identity before forwarding.
	var value = JSON.parse_string(str(_window.JSON.stringify(event.data)))
	if value is Dictionary: accept_packet(value)

func accept_packet(packet: Dictionary) -> bool:
	if packet.get("protocol") != 1 or packet.get("type") != "snapshot" or session.is_empty() or packet.get("session") != session: return false
	var revision = packet.get("revision")
	if not (revision is int or revision is float) or not is_finite(float(revision)) or float(revision) != floorf(float(revision)) or revision <= _revision: return false
	var s = packet.get("snapshot")
	if not s is Dictionary or not s.get("player") is Dictionary or not s.get("enemy") is Dictionary: return false
	var player_name = s.player.get("name")
	var enemy_name = s.enemy.get("name")
	var enemy_is_playable: bool = enemy_name in PLAYABLE_FIGHTERS
	if not player_name in PLAYABLE_FIGHTERS or not (enemy_name in PVE_ENEMIES or enemy_is_playable): return false
	var form = s.get("playerForm","base")
	if not form in ["base","charging","ssj3","rage"]: return false
	var enemy_form = s.get("enemyForm","base")
	if not enemy_form in ["base","charging","ssj3","rage"]: return false
	var is_michele: bool = s.player.name == "Michele Castaldo"
	var enemy_is_michele: bool = enemy_name == "Michele Castaldo"
	var is_marco: bool = s.player.name == "Marco Manna"
	var enemy_is_marco: bool = enemy_name == "Marco Manna"
	var is_antonio: bool = s.player.name == "Antonio Marino"
	if is_michele and form == "rage": return false
	if is_marco and form == "ssj3": return false
	if not is_michele and not is_marco and form != "base": return false
	if enemy_is_michele and enemy_form == "rage": return false
	if enemy_is_marco and enemy_form == "ssj3": return false
	if not enemy_is_michele and not enemy_is_marco and enemy_form != "base": return false
	if s.has("canineActive") and (not is_antonio or not s.canineActive is bool): return false
	if s.has("playerGuarding") and not s.playerGuarding is bool: return false
	if s.has("enemyGuarding") and not s.enemyGuarding is bool: return false
	if s.has("enemyTelegraph") and not s.enemyTelegraph is bool: return false
	if s.has("playerPostureBroken") and not s.playerPostureBroken is bool: return false
	if s.has("enemyPostureBroken") and not s.enemyPostureBroken is bool: return false
	if s.has("playerStanceActive") and not s.playerStanceActive is bool: return false
	if s.has("enemyStanceActive") and not s.enemyStanceActive is bool: return false
	if s.has("enemyDormant") and (enemy_name != "Avversario di prova" or not s.enemyDormant is bool): return false
	for side in ["player","enemy"]:
		for key in ["hp","maxHp","attack","defense","speed"]:
			var number = s[side].get(key)
			if not (number is int or number is float) or not is_finite(float(number)) or number < 0: return false
	if not s.get("cues") is Array or s.cues.size()>24 or not s.get("phase") in ["normal","domain","jackpot","rest"]: return false
	if not s.get("outcome") in ["","victory","defeat","fled"] or not s.get("paused") is bool: return false
	if s.has("reducedEffects") and not s.reducedEffects is bool: return false
	if s.has("scene"):
		var stage = s.scene
		if not stage is Dictionary or not stage.get("zoneId") is String or not stage.get("isBoss") is bool: return false
		if not _arena.has_zone(stage.zoneId): return false
	var now = s.get("nowMs")
	if not (now is int or now is float) or not is_finite(float(now)) or now < 0: return false
	for cue in s.cues:
		if not cue is Dictionary: return false
		for key in ["id","at","duration"]:
			var number = cue.get(key)
			if not (number is int or number is float) or not is_finite(float(number)) or number < 0: return false
		if not cue.get("kind") in ["attack","skill","ultimate","impact","transformation","founder","canine-entry","marco-ira","guard","counter","telegraph","status-pop","posture-break","tag-assist","dice","hit","crit","regen","domain","slot","jackpot","coin","death","pulse"]: return false
		if cue.kind in ["attack","skill","ultimate","impact","transformation","founder","marco-ira","guard","counter","telegraph","status-pop","posture-break","tag-assist"] and not cue.get("side") in ["player","enemy"]: return false
		if cue.kind in ["transformation","founder"] and (not is_michele or cue.side != "player"): return false
		if cue.kind == "canine-entry" and (not is_antonio or cue.get("side") != "player"): return false
		if cue.kind == "marco-ira" and not ((cue.side == "player" and is_marco) or (cue.side == "enemy" and enemy_is_marco)): return false
		if cue.has("passive"):
			if not cue.passive is String: return false
			if cue.kind != "attack" or cue.side != "player": return false
			if not ((is_michele and cue.passive == "michele-il-terzo") or (is_antonio and cue.passive == "rinforzi-canini")): return false
		if cue.has("introMs"):
			var ims = cue.get("introMs")
			if not cue.kind in ["skill","ultimate"] or not (ims is int or ims is float) or not is_finite(float(ims)) or float(ims) < 0.0 or float(ims) >= float(cue.duration): return false
		if cue.has("cardCast") and not cue.cardCast is bool: return false
		if cue.has("rank"):
			var rk = cue.get("rank")
			if not (rk is int or rk is float) or not (int(rk) in [1, 2, 3]) or float(rk) != floorf(float(rk)): return false
		if cue.has("animationArchetype") and (not cue.animationArchetype is String or not (cue.animationArchetype in VALID_ARCHETYPES)): return false
		if cue.has("godotMoveSlot") and (not cue.godotMoveSlot is String or not (cue.godotMoveSlot in VALID_MOVE_SLOTS)): return false
		if cue.has("element") and (not cue.element is String or not ELEMENT_ACCENTS.has(cue.element)): return false
		if cue.has("comboChainStep"):
			var cs = cue.get("comboChainStep")
			if not (cs is int or cs is float) or not is_finite(float(cs)) or float(cs) < 1.0: return false
		if cue.has("postureBroken") and not cue.postureBroken is bool: return false
		if cue.has("tagAssist") and not cue.tagAssist is bool: return false
		if cue.has("allyName") and not cue.allyName is String: return false
		if cue.has("bonded") and not cue.bonded is bool: return false
		if cue.has("ultimateOverdrive") and not cue.ultimateOverdrive is bool: return false
		if cue.has("heads") and not cue.heads is bool: return false
		if cue.has("result") and (cue.kind != "slot" or is_michele or not cue.result in ["miss","pair","jackpot"]): return false
		if cue.kind == "slot":
			if not cue.get("reels") is Array or cue.reels.size()!=3: return false
			for digit in cue.reels:
				if not (digit is int or digit is float) or not is_finite(float(digit)) or digit!=floorf(float(digit)) or digit < -1 or digit>9: return false
		if cue.kind == "dice":
			var face = cue.get("face")
			if not (face is int or face is float) or face!=floorf(float(face)) or face<1 or face>6: return false
	var player_recipe := _fighter_recipe(player_name, form)
	var enemy_recipe := _fighter_recipe(enemy_name, enemy_form)
	var player_key: String = str(player_recipe.get("lead", ""))
	var enemy_key: String = str(enemy_recipe.get("lead", ""))
	var missing_packs := _missing_packs_for_match(player_name, form, enemy_name, enemy_form)
	if not missing_packs.is_empty():
		_enqueue_packs(missing_packs, packet)
		return true
	if not _has_fighter_assets(player_name,player_key) or not _has_fighter_assets(enemy_name,enemy_key): return false
	_revision = int(revision)
	snapshot = s.duplicate(true)
	_now = float(now)
	_host_paused = s.paused
	var profile_changed := false
	var player_partner: String = str(player_recipe.get("partner", ""))
	var player_profile_id := "%s|%s|%s" % [player_name, player_key, player_partner]
	if player_profile_id != _player_profile_id:
		fighters.player.clear_partner()
		fighters.player.set_facing(1.0)
		fighters.player.configure(_meta.fighters[player_key])
		if not player_partner.is_empty():
			fighters.player.add_partner(_meta.fighters[player_partner], str(player_recipe.get("partner_name", "Partner")))
		if is_antonio and _canine == null:
			_canine = preload("res://battle/fighter.tscn").instantiate()
			_arena.add_child(_canine)
			_canine.configure(_meta.fighters.antonio_dog)
			_canine.hide()
		_player_key = player_key
		_player_card = player_name
		_player_profile_id = player_profile_id
		_pose_cues.erase("player")
		_attack = {}
		profile_changed = true
		layout_for_size(get_viewport_rect().size)
	var enemy_partner: String = str(enemy_recipe.get("partner", ""))
	var enemy_profile_id := "%s|%s|%s" % [enemy_name, enemy_key, enemy_partner]
	if enemy_profile_id != _enemy_profile_id:
		fighters.enemy.clear_partner()
		fighters.enemy.set_facing(-1.0 if enemy_is_playable else 1.0)
		fighters.enemy.configure(_meta.fighters[enemy_key])
		if not enemy_partner.is_empty():
			fighters.enemy.add_partner(_meta.fighters[enemy_partner], str(enemy_recipe.get("partner_name", "Partner")))
		_enemy_key = enemy_key
		_enemy_card = enemy_name
		_enemy_profile_id = enemy_profile_id
		_pose_cues.erase("enemy")
		_attack = {}
		profile_changed = true
		layout_for_size(get_viewport_rect().size)
	if profile_changed:
		_evict_unused_side_assets()
	var enemy_dormant: bool = enemy_name == "Avversario di prova" and bool(s.get("enemyDormant", false))
	if s.outcome != "victory" and not _is_defeated("enemy"):
		fighters.enemy.set_rest_action("sleep" if enemy_dormant else "idle")
	fighters.player.show()
	fighters.enemy.show()
	set_hidden(_hidden)
	_arena.show()
	var stage: Dictionary = s.get("scene",{"zoneId":"foresta","isBoss":false})
	if _arena.show_scene(stage.zoneId,stage.isBoss,s.phase if s.outcome.is_empty() else "normal"):
		layout_for_size(get_viewport_rect().size)
	_start_cues()
	if s.outcome != _outcome:
		_outcome = s.outcome
		if _outcome.is_empty():
			_marco_ko_at.clear()
		if _outcome in ["victory","defeat"]:
			var defeated := "enemy" if _outcome=="victory" else "player"
			var defeated_key := _enemy_key if defeated == "enemy" else _player_key
			var defeated_card := _enemy_card if defeated == "enemy" else _player_card
			_pose_cues.erase(defeated)
			if defeated == "player" and _player_key == "duo_michele":
				fighters.player.position = _homes.player
				fighters.player.apply_travel(_homes.player,0)
			if defeated == "enemy" and _enemy_key == "duo_michele":
				fighters.enemy.position = _homes.enemy
				fighters.enemy.apply_travel(_homes.enemy,0)
			if defeated_card == "Marco Manna" and defeated_key == "marco_pasta":
				_marco_ko_at[defeated] = _now
			fighters[defeated].play_action("defeat",{})
	_draw_cues()
	summary_changed.emit("%s %d/%d HP; %s %d/%d HP; %s; %s" % [s.player.name,s.player.hp,s.player.maxHp,s.enemy.name,s.enemy.hp,s.enemy.maxHp,s.phase,s.outcome])
	return true

func _resolve_cue_accent(cue: Dictionary) -> Color:
	var elem := str(cue.get("element", ""))
	if ELEMENT_ACCENTS.has(elem):
		return ELEMENT_ACCENTS[elem]
	if cue.has("accentColor") and not str(cue.accentColor).is_empty():
		return Color(str(cue.accentColor))
	return Color("f5b841")

func _resolve_move_slot(cue: Dictionary) -> String:
	var explicit := str(cue.get("godotMoveSlot", ""))
	if not explicit.is_empty():
		return explicit
	var arch := str(cue.get("animationArchetype", ""))
	match arch:
		"ultimate_overdrive":
			return "ultimate"
		"strike_heavy":
			return "attack_2"
		"strike_light", "multi_slash", "ranged_burst":
			return "attack_1"
		"stance_aura", "guard_barrier":
			return "stance"
		"support_pulse", "debuff_hex":
			return "support"
	if str(cue.get("kind", "")) == "ultimate" or bool(cue.get("ultimateOverdrive", false)):
		return "ultimate"
	return "attack"

func add_camera_trauma(amount: float) -> void:
	if snapshot.get("reducedEffects", false):
		return
	_cam_trauma = clampf(_cam_trauma + amount, 0.0, 1.0)

func trigger_hit_stop(duration: float = 0.045, slow: float = 0.05) -> void:
	if snapshot.get("reducedEffects", false) or duration <= 0.0 or not is_inside_tree():
		return
	_hit_stop_id += 1
	var my_id := _hit_stop_id
	_hit_stop_active = true
	Engine.time_scale = clampf(slow, 0.02, 1.0)
	await get_tree().create_timer(duration, true, false, true).timeout
	if is_inside_tree() and my_id == _hit_stop_id:
		Engine.time_scale = 1.0
		_hit_stop_active = false

func _start_cues() -> void:
	if snapshot.is_empty(): return
	var form: String = snapshot.get("playerForm","base")
	for cue in snapshot.cues:
		if _now<float(cue.at) or _seen.has(cue.id): continue
		_seen[cue.id] = true
		if _seen.size()>128: _seen.erase(_seen.keys()[0])
		if _now-cue.at >=cue.duration: continue
		var side: String = cue.get("side","player")
		if not fighters.has(side): continue
		if cue.kind in ["attack","skill","ultimate","transformation","canine-entry","marco-ira"]:
			if cue.kind == "transformation" and form != "charging": continue
			_pose_cues[side] = cue.duplicate()
			var has_active_skill: bool = cue.kind == "skill" and (cue.has("vfx") or cue.has("animationArchetype") or bool(cue.get("cardCast", false)))
			if cue.kind == "attack" or cue.kind == "ultimate" or has_active_skill:
				var arch := str(cue.get("animationArchetype", ""))
				if not (arch in ["stance_aura", "guard_barrier", "support_pulse", "debuff_hex"]):
					fighters[side].begin_attack()
				_attack = cue.duplicate()
		elif cue.kind == "impact" and not (side == "player" and form == "charging"): _pose_cues[side] = cue.duplicate()
		elif cue.kind == "posture-break": _pose_cues[side] = {"id": cue.id, "kind": "impact", "side": side, "at": cue.at, "duration": minf(600.0, float(cue.duration))}
		elif cue.kind == "founder": _founder_cue = cue.duplicate()
		elif cue.kind == "death":
			_pose_cues.erase("player")
			fighters.player.play_action("defeat",{})
		elif cue.kind == "domain":
			_pose_cues.player = cue.duplicate()
	_start_responses()

func _start_responses() -> void:
	if _player_card != "Ugo e Cesarini" or _is_defeated("player"): return
	for cue in snapshot.cues:
		if cue.kind != "slot" or not cue.has("result") or _response_seen.has(cue.id): continue
		var at := float(cue.at)+2700.0
		if _now < at or _now >= at+900: continue
		var current: Dictionary = _pose_cues.get("player",{})
		if not current.is_empty() and current.kind in ["attack","domain","transformation"] and _now < current.at+current.duration: continue
		_response_seen[cue.id] = true
		if _response_seen.size()>128: _response_seen.erase(_response_seen.keys()[0])
		_pose_cues.player = {"kind":"failure" if cue.result == "miss" else "success","at":at,"duration":900}

func _show_kamehameha(progress: float) -> void:
	if not _ensure_michele_effect("kamehameha"): return
	var info: Dictionary = _meta.effects.kamehameha
	var count: int = _effect_textures.kamehameha.size()
	var frame: Texture2D = _effect_textures.kamehameha[mini(int(progress*count),count-1)]
	_beam.texture = frame
	_beam.offset = -Vector2(info.origin[0],info.origin[1])
	if info.get("kind","") == "pressure-ripple":
		var start: Vector2 = _homes.player+Vector2(152,-290)*fighters.player.scale
		var end: Vector2 = _homes.enemy+Vector2(0,-85)*fighters.enemy.scale
		_beam.position = start.lerp(end,smoothstep(0.27,0.50,progress))
		_beam.rotation = 0
		_beam.scale = fighters.player.scale*0.7
		_beam.visible = progress >= 0.18 and progress < 0.9
		return
	# One presentation clock drives the hip charge, palm release and recovery.
	# It consumes the host's activation cue; it never counts hits or inflicts damage.
	var release := smoothstep(10.0/24.0,12.0/24.0,progress)
	var hand: Vector2 = Vector2(-18,-57).lerp(Vector2(38,-86),release)
	var start: Vector2 = _homes.player + hand*fighters.player.scale
	var end: Vector2 = _homes.enemy + Vector2(0,-85)*fighters.enemy.scale
	_beam.position = start
	_beam.rotation = (end-start).angle() if progress >= 11.0/24.0 else 0.0
	_beam.scale = fighters.player.scale
	_beam.visible = progress >= 2.0/24.0 and progress < 21.0/24.0
	if _beam.visible and progress >= 11.0/24.0:
		# Keep the emitter round and attached to the hands. Stretch only the beam shaft.
		if _beam_cap_atlas == null:
			_beam_cap_atlas = AtlasTexture.new()
			_beam_cap_atlas.region = Rect2(0,0,125,180)
		_beam_cap_atlas.atlas = frame
		_beam.texture = _beam_cap_atlas
		if _beam_shaft_atlas == null:
			_beam_shaft_atlas = AtlasTexture.new()
			_beam_shaft_atlas.region = Rect2(125,0,101,180)
		_beam_shaft_atlas.atlas = frame
		_beam_tail.texture = _beam_shaft_atlas
		_beam_tail.offset = Vector2(0,-float(info.origin[1]))
		_beam_tail.rotation = _beam.rotation
		var cap_length: float = (125-float(info.origin[0]))*fighters.player.scale.x
		_beam_tail.position = start + Vector2.RIGHT.rotated(_beam.rotation)*cap_length
		_beam_tail.scale = Vector2(maxf(0,(end-start).length()-cap_length)/101.0,fighters.player.scale.y)
		_beam_tail.show()

func layout_for_size(view: Vector2) -> void:
	if _arena == null: return
	_arena.position = Vector2.ZERO
	_arena.size = view
	var ground: float = _arena.layout_stage(view)
	var player_bounds: Vector2 = fighters.player.horizontal_bounds()
	var enemy_bounds: Vector2 = fighters.enemy.horizontal_bounds()
	var width_per_height: float = (player_bounds.y-player_bounds.x)/fighters.player._base_height+(enemy_bounds.y-enemy_bounds.x)/fighters.enemy._base_height
	var height: float = minf(minf(430.0,view.y*0.62),maxf(1,view.x-28)/width_per_height)
	for side in fighters:
		_homes[side] = Vector2(view.x*(0.26 if side=="player" else 0.74),ground)
		fighters[side].set_display_height(height)
	_homes.player.x = maxf(_homes.player.x,8-player_bounds.x*fighters.player.scale.y)
	var enemy_minimum: float = _homes.player.x+player_bounds.y*fighters.player.scale.y+12-enemy_bounds.x*fighters.enemy.scale.y
	_homes.enemy.x = minf(maxf(_homes.enemy.x,enemy_minimum),view.x-8-enemy_bounds.y*fighters.enemy.scale.y)
	for side in fighters: fighters[side].position = _homes[side]
	_title.position = Vector2(0,view.y*0.09)
	_title.size = Vector2(view.x,view.y*0.24)
	_title.add_theme_font_size_override("font_size",int(clampf(view.y*0.075,20,38)))
	_badge.position = Vector2(0,view.y*0.12)
	_badge.size = Vector2(view.x,70)
	if _passive_fx != null and _homes.has("player"):
		_passive_fx.position = _homes.player + Vector2(0,-minf(120.0,view.y*0.26))

func set_host_hidden(value: bool) -> void:
	_host_paused = value
	set_hidden(_hidden)

func set_hidden(value: bool) -> void:
	_hidden = value
	for fighter in fighters.values(): fighter.suspended = _hidden or _host_paused
	if _canine != null: _canine.suspended = _hidden or _host_paused
	if _arena != null:
		_arena.set_atmosphere_state(bool(snapshot.get("reducedEffects", false)), _hidden or _host_paused)

func _process(delta: float) -> void:
	if _cam_trauma > 0.0:
		var real_dt := minf(delta / maxf(Engine.time_scale, 0.0001), 0.1)
		_cam_trauma = maxf(_cam_trauma - CAM_TRAUMA_DECAY * real_dt, 0.0)
		_cam_shake_t += real_dt * 34.0
	if snapshot.is_empty() or _hidden or _host_paused: return
	_now += minf(delta,0.1)*1000
	_draw_cues()

func _draw_cues() -> void:
	_start_cues()
	_duo_fx.present({})
	_motion_fx.clear_frame()
	_tactical_fx.clear_frame()
	_ranged_shots.clear()
	_badge.text = ""
	_title.text = ""
	_title.modulate.a = 1.0
	_aura.hide()
	_blast.hide()
	_beam.hide()
	_beam_tail.hide()
	_pot_projectile.hide()
	for side in fighters:
		fighters[side].sprite.modulate = Color.WHITE
		if fighters[side].companion != null:
			fighters[side].companion.sprite.modulate = Color.WHITE
		fighters[side].set_dash_pose()
	for side in _pose_cues.keys():
		var pose: Dictionary = _pose_cues[side]
		var elapsed := _now-float(pose.at)
		if elapsed>=float(pose.duration):
			fighters[side].finish_sampled_action()
			_pose_cues.erase(side)
			continue
		if pose.kind == "marco-ira":
			_present_marco_ira(side, elapsed, float(pose.duration))
			continue
		var intro_ms: float = maxf(0.0, float(pose.get("introMs", 0.0))) if pose.kind in ["skill", "ultimate"] else 0.0
		var pose_duration: float = float(pose.duration)
		if intro_ms > 0.0:
			if elapsed < intro_ms:
				fighters[side].active_actor().sample_idle_guard()
				continue
			elapsed -= intro_ms
			pose_duration = maxf(1.0, pose_duration - intro_ms)
		var pose_arch := str(pose.get("animationArchetype", ""))
		var is_stationary_cast := pose_arch in STATIONARY_ARCHETYPES
		var has_active_skill: bool = pose.kind == "skill" and (pose.has("vfx") or not pose_arch.is_empty() or bool(pose.get("cardCast", false)))
		var is_active_strike: bool = pose.kind == "attack" or pose.kind == "ultimate" or has_active_skill
		var preferred_slot := _resolve_move_slot(pose)
		var action: String = "kamehameha" if pose.get("passive") == "michele-il-terzo" else "hit" if pose.kind == "impact" else preferred_slot if is_active_strike else pose.kind
		if pose.kind == "canine-entry": action = "rinforzi"
		if pose.get("passive") == "rinforzi-canini": action = "reinforced"
		var side_ranged: bool = (side=="player" and _player_key=="michele_ss3") or (side=="enemy" and _enemy_key=="michele_ss3")
		var actor_node: Node2D = fighters[side].active_actor()
		var actor_stationary: bool = actor_node.is_stationary()
		if is_active_strike:
			action = actor_node.resolve_action_slot(action, "idle" if pose_arch in ["stance_aura", "guard_barrier", "support_pulse", "debuff_hex"] else "attack")
		if is_active_strike and not pose.has("passive") and not side_ranged and not actor_stationary and not is_stationary_cast:
			var t := elapsed/maxf(1,pose_duration)
			var actor_anims: Dictionary = actor_node._animations
			var uses_fast_card_curve: bool = (not pose_arch.is_empty()) or pose.kind == "skill" or pose.kind == "ultimate" or bool(pose.get("ultimateOverdrive", false))
			if uses_fast_card_curve:
				# Crisp grounded 2D fighter timing: flash-step -> planted strike -> snappy backstep
				var strike_start := 0.34 if pose_arch == "strike_heavy" else 0.26
				var strike_end := 0.72 if pose_arch == "strike_heavy" else 0.70
				if t < strike_start:
					if actor_node.uses_dash_glide():
						actor_node.sample_dash_frame(false)
					else:
						actor_node.sample_idle_guard()
					continue
				if t >= strike_end:
					if actor_node.uses_dash_glide():
						actor_node.sample_dash_frame(true)
					else:
						actor_node.sample_idle_guard()
					continue
				var strike_span := maxf(0.01, strike_end - strike_start)
				var st := clampf((t - strike_start) / strike_span, 0.0, 1.0)
				# Windup -> contact peak at st=0.45 -> crisp hold -> follow-through
				var progress := 0.5 * clampf(st / 0.44, 0.0, 1.0) if st < 0.44 else (0.5 if st < 0.54 else 0.5 + 0.499 * clampf((st - 0.54) / 0.46, 0.0, 1.0))
				elapsed = progress * pose_duration
			elif actor_node.uses_dash_glide():
				# Reusable grounded dash-glide for fighters without advance sheets
				if t < 0.36:
					actor_node.sample_dash_frame(false)
					continue
				if t >= 0.72:
					actor_node.sample_dash_frame(true)
					continue
				var progress := 0.5*clampf((t-0.36)/0.19,0,1) if t<0.55 else 0.5+0.499*clampf((t-0.55)/0.08,0,1) if t<0.63 else 0.999
				elapsed = progress*pose_duration
			else:
				# Hold standing guard outside the planted strike window so boundary frames
				# (0..0.08, 0.70, 0.98..1.00) never flash a stray attack frame for any fighter.
				if t < 0.40 or t >= 0.70:
					actor_node.sample_idle_guard()
					continue
				# Run into a planted wind-up, strike, contact hold, then recover.
				var progress := 0.5*clampf((t-0.4)/0.15,0,1) if t<0.55 else 0.5 if t<0.585 else 0.5+0.499*clampf((t-0.585)/0.115,0,1)
				var animation: Dictionary = actor_anims.get(action, actor_anims.get("attack", {}))
				if animation.get("rhythm","") == "three-pats":
					progress = clampf((t-0.40)/0.30,0,0.999)
				elapsed = progress*pose_duration
		elif is_active_strike and not pose.has("passive") and side_ranged:
			var t := elapsed/maxf(1,pose_duration)
			var progress := lerpf(0,7.0/24.0,clampf(t/0.28,0,1)) if t<0.28 else lerpf(7.0/24.0,14.0/24.0,clampf((t-0.28)/0.54,0,1)) if t<0.82 else lerpf(14.0/24.0,0.999,clampf((t-0.82)/0.18,0,1))
			elapsed = progress*pose_duration
		# Hit frame0 is the unchanged guard; show the first visible flinch at contact.
		var profile: Dictionary = _meta.fighters[_player_key if side=="player" else _enemy_key]
		var hit_start: int = profile.get("hit_start_frame",1)
		fighters[side].sample_action(action,elapsed,pose_duration,hit_start if pose.kind=="impact" else 0)
	if not _founder_cue.is_empty():
		var elapsed: float = _now-float(_founder_cue.at)
		if _outcome.is_empty() and _player_card == "Michele Castaldo" and elapsed>=0 and elapsed<float(_founder_cue.duration):
			fighters.player.sample_action("founder",elapsed,float(_founder_cue.duration))
			_badge.text = "FONDATORE · 1 HP"
		else:
			_founder_cue = {}
			if _outcome.is_empty() and not _pose_cues.has("player"): fighters.player.finish_sampled_action()
	for side in _homes:
		if _is_defeated(side): continue
		fighters[side].position = _homes[side]
		fighters[side].apply_travel(_homes[side],0)
	var ranged: bool = _player_key == "michele_ss3"
	var enemy_ranged: bool = _enemy_key == "michele_ss3"
	if not _attack.is_empty() and _attack.get("passive") != "rinforzi-canini" and not _is_defeated(_attack.side):
		var atk_intro: float = maxf(0.0, float(_attack.get("introMs", 0.0))) if _attack.kind in ["skill", "ultimate"] else 0.0
		var atk_dur: float = maxf(1.0, float(_attack.duration) - atk_intro)
		var t := (_now - float(_attack.at) - atk_intro) / atk_dur
		if t>=0 and t<1:
			var side: String = _attack.side
			var target: String = "enemy" if side=="player" else "player"
			var approach := clampf((t-0.08)/0.32,0,1)
			var recovery := clampf((t-0.70)/0.28,0,1)
			var attack_ranged: bool = (ranged and side == "player") or (enemy_ranged and side == "enemy")
			var actor_stationary: bool = fighters[side].active_actor().is_stationary()
			if _attack.get("passive") == "michele-il-terzo":
				_show_kamehameha(t)
			elif actor_stationary:
				fighters[side].position = _homes[side]
				fighters[side].apply_travel(_homes[side], 0.0)
				if t >= 0.50 and t < 0.72:
					var muzzle: Vector2 = _tactical_fx.to_local(fighters[side].strike_origin())
					var tgt_h: float = fighters[target]._base_height * absf(fighters[target].scale.y)
					var impact_pos: Vector2 = _tactical_fx.to_local(_homes[target] + Vector2(0.0, -tgt_h * 0.52))
					_ranged_shots.append({
						"side": side,
						"origin": muzzle,
						"target": impact_pos,
						"flight": clampf((t - 0.50) / 0.12, 0.0, 1.0),
						"muzzle_alpha": clampf(1.0 - (t - 0.50) / 0.07, 0.0, 1.0),
						"impact_alpha": clampf(1.0 - (t - 0.62) / 0.10, 0.0, 1.0) if t >= 0.62 else 0.0,
						"scale": absf(fighters[side].scale.y),
					})
			elif not attack_ranged:
				var actor: Node2D = fighters[side].active_actor()
				var reduced: bool = snapshot.get("reducedEffects", false)
				var atk_kind: String = str(_attack.kind)
				var atk_arch: String = str(_attack.get("animationArchetype", ""))
				var atk_rank: int = clampi(int(_attack.get("rank", 1)), 1, 3)
				var atk_accent := _resolve_cue_accent(_attack)
				var reach: float = fighters[side].strike_reach()*absf(fighters[side].scale.x)
				var padding: float = actor._animations.get("attack",{}).get("target_padding",0.0)*absf(fighters[target].scale.x)*(fighters[target]._base_height/128.0)
				var offset := (reach+padding)*(-1.0 if target=="enemy" else 1.0)
				var end: Vector2 = _homes[target]+fighters[target].contact_offset()+Vector2(offset,0)-fighters[side].contact_offset()
				var dir_to_target := signf(end.x - _homes[side].x)
				var is_ult_drive: bool = atk_kind == "ultimate" or atk_arch == "ultimate_overdrive" or bool(_attack.get("ultimateOverdrive", false))
				if atk_arch in ["stance_aura", "guard_barrier", "support_pulse", "debuff_hex"]:
					# Grounded planted cast — ZERO goofy jump! Crisp squash-and-stretch boot plant.
					fighters[side].position = _homes[side]
					fighters[side].apply_travel(_homes[side], 0.0)
					if not reduced:
						if t < 0.18:
							var sq := sin(clampf(t / 0.18, 0.0, 1.0) * PI)
							var is_stance := atk_arch in ["stance_aura", "guard_barrier"]
							actor.set_dash_pose(0.0, Vector2(1.0 + (0.14 if is_stance else 0.09) * sq, 1.0 - (0.16 if is_stance else 0.10) * sq))
						elif t < 0.34:
							var rec := sin(clampf((t - 0.18) / 0.16, 0.0, 1.0) * PI)
							actor.set_dash_pose(0.0, Vector2(1.0 - 0.04 * rec, 1.0 + 0.05 * rec))
				elif atk_arch == "ranged_burst":
					# Grounded firing/casting stance recoil — ZERO jump!
					var recoil_px := 0.0
					if not reduced:
						if t < 0.12:
							var coil := sin(clampf(t / 0.12, 0.0, 1.0) * PI * 0.5)
							actor.set_dash_pose(-0.08 * coil, Vector2(1.0 + 0.10 * coil, 1.0 - 0.11 * coil))
						elif t < 0.34:
							var rp := clampf((t - 0.12) / 0.22, 0.0, 1.0)
							var kick := sin(rp * PI)
							recoil_px = -dir_to_target * 16.0 * kick
							actor.set_dash_pose(-0.16 * kick, Vector2(1.0 - 0.07 * kick, 1.0 + 0.08 * kick))
					fighters[side].position = _homes[side] + Vector2(recoil_px, 0.0)
					fighters[side].apply_travel(_homes[side], 0.0)
				elif is_ult_drive:
					# Ultimate Overdrive: 100% GROUNDED supersonic flash-step blitz + rapid multi-impact finisher! (ZERO goofy float!)
					var amount := 0.0
					var jab_px := 0.0
					var fx_dir := 0.0
					var fx_prog := -1.0
					if t < 0.08:
						var coil := sin(clampf(t / 0.08, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(-0.14 * coil, Vector2(1.0 + 0.20 * coil, 1.0 - 0.22 * coil))
					elif t < 0.26:
						var p := clampf((t - 0.08) / 0.18, 0.0, 1.0)
						amount = 1.0 - pow(1.0 - p, 4.2)
						var vel := pow(1.0 - p, 1.1) * sin(clampf(p * 4.0, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(0.34 * vel, Vector2(1.0 + 0.22 * vel, 1.0 - 0.14 * vel))
						fx_dir = dir_to_target
						fx_prog = p
					elif t < 0.70:
						amount = 1.0
						if not reduced:
							if t < 0.32:
								var brake := sin(clampf((t - 0.26) / 0.06, 0.0, 1.0) * PI)
								actor.set_dash_pose(0.10 * brake, Vector2(1.0 + 0.14 * brake, 1.0 - 0.15 * brake))
							else:
								# 3 crisp grounded horizontal finisher impact snaps
								var flurry_p := clampf((t - 0.32) / 0.38, 0.0, 1.0)
								var pulse := sin(flurry_p * PI * 3.0)
								jab_px = dir_to_target * 10.0 * absf(pulse)
								actor.set_dash_pose(0.12 * pulse, Vector2(1.0 + 0.09 * absf(pulse), 1.0 - 0.08 * absf(pulse)))
					elif t < 0.94:
						var p := clampf((t - 0.70) / 0.24, 0.0, 1.0)
						amount = pow(1.0 - p, 2.6)
						var vel := sin(p * PI)
						if not reduced:
							actor.set_dash_pose(-0.20 * vel, Vector2(1.0 + 0.10 * vel, 1.0 - 0.08 * vel))
						fx_dir = -dir_to_target
						fx_prog = p
					else:
						amount = 0.0
						if not reduced:
							var land := sin(clampf((t - 0.94) / 0.06, 0.0, 1.0) * PI)
							actor.set_dash_pose(0.0, Vector2(1.0 + 0.10 * land, 1.0 - 0.11 * land))
					fighters[side].position = _homes[side].lerp(end, amount) + Vector2(jab_px, 0.0)
					fighters[side].apply_travel(_homes[side], amount)
					if fx_prog >= 0.0:
						_motion_fx.present(actor, fx_dir, fx_prog, reduced, true, Color(1.0, 0.78, 0.28, 1.0), 3)
				elif atk_arch == "strike_heavy":
					# Strike Heavy: Deep low stance coil -> ground blitz -> crushing directional smash! (100% grounded)
					var amount := 0.0
					var fx_dir := 0.0
					var fx_prog := -1.0
					if t < 0.14:
						var coil := sin(clampf(t / 0.14, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(-0.14 * coil, Vector2(1.0 + 0.18 * coil, 1.0 - 0.20 * coil))
					elif t < 0.34:
						var p := clampf((t - 0.14) / 0.20, 0.0, 1.0)
						amount = 1.0 - pow(1.0 - p, 3.8)
						var vel := pow(1.0 - p, 1.1) * sin(clampf(p * 3.8, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(0.30 * vel, Vector2(1.0 + 0.18 * vel, 1.0 - 0.12 * vel))
						fx_dir = dir_to_target
						fx_prog = p
					elif t < 0.72:
						amount = 1.0
						if not reduced and t >= 0.48 and t < 0.58:
							var slam := sin(clampf((t - 0.48) / 0.10, 0.0, 1.0) * PI)
							actor.set_dash_pose(0.18 * slam, Vector2(1.0 + 0.16 * slam, 1.0 - 0.16 * slam))
					elif t < 0.95:
						var p := clampf((t - 0.72) / 0.23, 0.0, 1.0)
						amount = pow(1.0 - p, 2.4)
						var vel := sin(p * PI)
						if not reduced:
							actor.set_dash_pose(-0.18 * vel, Vector2(1.0 + 0.08 * vel, 1.0 - 0.07 * vel))
						fx_dir = -dir_to_target
						fx_prog = p
					else:
						amount = 0.0
						if not reduced:
							var land := sin(clampf((t - 0.95) / 0.05, 0.0, 1.0) * PI)
							actor.set_dash_pose(0.0, Vector2(1.0 + 0.09 * land, 1.0 - 0.10 * land))
					fighters[side].position = _homes[side].lerp(end, amount)
					fighters[side].apply_travel(_homes[side], amount)
					if fx_prog >= 0.0:
						_motion_fx.present(actor, fx_dir, fx_prog, reduced, true, atk_accent, atk_rank)
				elif atk_kind == "skill" or atk_arch in ["strike_light", "multi_slash"]:
					# Strike Light / Multi-Slash / Card Skill: Snappy 0.06s squash -> explosive flash-step dash with 3 afterimages -> crisp grounded strike!
					var amount := 0.0
					var jab_px := 0.0
					var fx_dir := 0.0
					var fx_prog := -1.0
					if t < 0.06:
						var coil := sin(clampf(t / 0.06, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(-0.07 * coil, Vector2(1.0 + 0.12 * coil, 1.0 - 0.14 * coil))
					elif t < 0.26:
						var p := clampf((t - 0.06) / 0.20, 0.0, 1.0)
						amount = 1.0 - pow(1.0 - p, 4.0)
						var vel := pow(1.0 - p, 1.1) * sin(clampf(p * 3.8, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(0.28 * vel, Vector2(1.0 + 0.18 * vel, 1.0 - 0.11 * vel))
						fx_dir = dir_to_target
						fx_prog = p
					elif t < 0.70:
						amount = 1.0
						if not reduced:
							if t < 0.32:
								var brake := sin(clampf((t - 0.26) / 0.06, 0.0, 1.0) * PI)
								actor.set_dash_pose(0.08 * brake, Vector2(1.0 + 0.09 * brake, 1.0 - 0.10 * brake))
							elif atk_arch == "multi_slash":
								var flurry_p := clampf((t - 0.32) / 0.36, 0.0, 1.0)
								var pulse := sin(flurry_p * PI * 2.5)
								jab_px = dir_to_target * 9.0 * absf(pulse)
								actor.set_dash_pose(0.11 * pulse, Vector2(1.0 + 0.07 * absf(pulse), 1.0 - 0.07 * absf(pulse)))
					elif t < 0.94:
						var p := clampf((t - 0.70) / 0.24, 0.0, 1.0)
						amount = pow(1.0 - p, 2.6)
						var vel := sin(p * PI)
						if not reduced:
							actor.set_dash_pose(-0.17 * vel, Vector2(1.0 + 0.08 * vel, 1.0 - 0.07 * vel))
						fx_dir = -dir_to_target
						fx_prog = p
					else:
						amount = 0.0
						if not reduced:
							var land := sin(clampf((t - 0.94) / 0.06, 0.0, 1.0) * PI)
							actor.set_dash_pose(0.0, Vector2(1.0 + 0.07 * land, 1.0 - 0.08 * land))
					fighters[side].position = _homes[side].lerp(end, amount) + Vector2(jab_px, 0.0)
					fighters[side].apply_travel(_homes[side], amount)
					if fx_prog >= 0.0:
						_motion_fx.present(actor, fx_dir, fx_prog, reduced, true, atk_accent, atk_rank)
				elif actor.uses_dash_glide():
					# Grounded flash-step dash for fighters without advance sheets (ZERO vertical hop!)
					var amount := 0.0
					var fx_dir := 0.0
					var fx_prog := -1.0
					if t < 0.07:
						var coil := sin(clampf(t / 0.07, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(-0.07 * coil, Vector2(1.0 + 0.10 * coil, 1.0 - 0.12 * coil))
					elif t < 0.36:
						var p := clampf((t - 0.07) / 0.29, 0.0, 1.0)
						amount = 1.0 - pow(1.0 - p, 3.6)
						var vel := pow(1.0 - p, 1.15) * sin(clampf(p * 3.5, 0.0, 1.0) * PI * 0.5)
						if not reduced:
							actor.set_dash_pose(0.24 * vel, Vector2(1.0 + 0.14 * vel, 1.0 - 0.09 * vel))
						fx_dir = dir_to_target
						fx_prog = p
					elif t < 0.72:
						amount = 1.0
						if t < 0.41 and not reduced:
							var settle := sin(clampf((t - 0.36) / 0.05, 0.0, 1.0) * PI)
							actor.set_dash_pose(0.06 * settle, Vector2(1.0 + 0.07 * settle, 1.0 - 0.08 * settle))
					elif t < 0.96:
						var p := clampf((t - 0.72) / 0.24, 0.0, 1.0)
						amount = pow(1.0 - p, 2.4)
						var vel := sin(p * PI)
						if not reduced:
							actor.set_dash_pose(-0.15 * vel, Vector2(1.0 + 0.06 * vel, 1.0 - 0.06 * vel))
						fx_dir = -dir_to_target
						fx_prog = p
					else:
						amount = 0.0
						if not reduced:
							var land := sin(clampf((t - 0.96) / 0.04, 0.0, 1.0) * PI)
							actor.set_dash_pose(0.0, Vector2(1.0 + 0.06 * land, 1.0 - 0.07 * land))
					fighters[side].position = _homes[side].lerp(end, amount)
					fighters[side].apply_travel(_homes[side], amount)
					if fx_prog >= 0.0:
						_motion_fx.present(actor, fx_dir, fx_prog, reduced, true, Color(0, 0, 0, 0), atk_rank)
				else:
					var returning := t >= 0.70
					var phase := recovery if returning else approach
					var travel := smoothstep(0.0,1.0,phase)
					var pose_progress := travel
					if actor._locomotion.get("mode") == "mechanical":
						# Two eased footfalls with a stop between them. The atlas still plays through the stop.
						travel = 0.5*(smoothstep(0.12,0.42,phase)+smoothstep(0.55,0.90,phase))
						pose_progress = phase
					var amount := 1.0-travel if returning else travel
					fighters[side].position = _homes[side].lerp(end,amount)
					fighters[side].apply_travel(_homes[side],amount)
					if (t>0.08 and t<0.40) or (t>=0.70 and t<1.0):
						var total: float = _homes[side].distance_to(end)/absf(fighters[side].scale.x)
						fighters[side].sample_locomotion((1.0+pose_progress if returning else pose_progress)*total,total,returning)
						if actor._locomotion.get("mode","burst") == "burst" and actor._animations.has("advance") and t < 0.98:
							var direction := signf(end.x-_homes[side].x)*(-1.0 if t>=0.70 else 1.0)
							_motion_fx.present(actor,direction,recovery if t>=0.70 else approach,reduced)
				var is_ugo_attack: bool = (side == "player" and _player_card == "Ugo e Cesarini") or (side == "enemy" and _enemy_card == "Ugo e Cesarini")
				if is_ugo_attack and t >= 0.55 and t < 0.70:
					_duo_fx.present({"kind":"impact","origin":_duo_fx.to_local(fighters[side].strike_origin()),"member":fighters[side]._active_member,"strength":1.0-(t-0.55)/0.15,"size":clampf(absf(fighters[side].scale.x),0.6,1.4),"reduced":snapshot.get("reducedEffects",false)})
			elif t >= 0.28 and _ensure_michele_effect("ki_blast"):
				# Grounded ranged ki blast — ZERO goofy levitation!
				if (str(_attack.kind) == "ultimate" or bool(_attack.get("ultimateOverdrive", false))) and not snapshot.get("reducedEffects", false):
					var brace := sin(clampf(t / 0.28, 0.0, 1.0) * PI)
					fighters[side].active_actor().set_dash_pose(-0.08 * brace, Vector2(1.0 + 0.09 * brace, 1.0 - 0.10 * brace))
				var progress := clampf((t-0.28)/0.72,0,0.999)
				var count: int = _effect_textures.ki_blast.size()
				var frame_progress := lerpf(2.0/count,6.0/count,clampf(progress/0.73,0,1)) if progress<=0.73 else lerpf(6.0/count,0.999,clampf((progress-0.73)/0.27,0,1))
				_blast.texture = _effect_textures.ki_blast[mini(int(frame_progress*count),count-1)]
				_blast.scale = fighters[side].scale
				var start: Vector2 = _homes[side] + Vector2(152,-290)*fighters[side].scale
				var end: Vector2 = _homes[target] + Vector2(0,-85)*fighters[target].scale
				_blast.position = start.lerp(end,smoothstep(0.05,0.73,progress))
				_blast.show()
	_present_antonio_canine()
	_present_tactical_fx()
	_present_marco_ko_fallback()
	if ranged and _outcome.is_empty() and _ensure_michele_effect("transformation_aura"):
		_show_aura(int(_now/120.0)%_effect_textures.transformation_aura.size(),0.32)
	if _player_card == "Ugo e Cesarini" and snapshot.phase == "jackpot" and _outcome.is_empty() and _duo_fx.frame.is_empty():
		_duo_fx.present({"kind":"jackpot","extent":_arena.size,"elapsed":_now/1000.0,"reduced":snapshot.get("reducedEffects",false)})
	for cue in snapshot.cues:
		var elapsed: float = _now-float(cue.at)
		if elapsed<0 or elapsed>=float(cue.duration): continue
		match str(cue.kind):
			"canine-entry":
				if _outcome.is_empty(): _title.text = "RINFORZI CANINI"
			"marco-ira":
				if _outcome.is_empty() and elapsed < float(cue.duration) * 0.85: _title.text = "IRA DEL MURCIA"
			"transformation":
				if snapshot.get("playerForm","base") == "charging" and _outcome.is_empty() and _ensure_michele_effect("transformation_aura"):
					var count: int = _effect_textures.transformation_aura.size()
					_show_aura(mini(int(elapsed/maxf(1,float(cue.duration))*count),count-1),1.0)
					_title.text = "RISVEGLIO" if elapsed >= float(cue.duration)*0.72 else ""
			"domain":
				_title.text = "DOMAIN\nEXPANSION" if elapsed>=1250 else "DOMAIN" if elapsed>=600 else ""
				if _player_card == "Ugo e Cesarini" and fighters.player.companion != null and _outcome.is_empty():
					var origins := [fighters.player.sprite.global_position+Vector2(0,-80)*fighters.player.scale,fighters.player.companion.sprite.global_position+Vector2(0,-80)*fighters.player.scale]
					_duo_fx.present({"kind":"domain","origins":origins,"progress":elapsed/float(cue.duration),"strength":sin(elapsed/float(cue.duration)*PI),"size":clampf(fighters.player.scale.x,0.6,1.4),"reduced":snapshot.get("reducedEffects",false)})
			"dice": _badge.text = "DADO %d" % cue.get("face",0)
			"coin": _badge.text = ("TESTA" if cue.heads else "CROCE") if cue.has("heads") else "ULTIMA PUNTATA · ?"
			"slot":
				var digits: Array[String] = []
				for n in cue.get("reels",[-1,-1,-1]): digits.append(str(n) if n>=0 else str(int(_now/47)%10))
				_badge.text = "  ".join(digits)
			"jackpot": _badge.text = "JACKPOT"
	_apply_tactical_badges()
	_sample_passive_fx()

func _present_tactical_fx() -> void:
	var tint_rect: ColorRect = _arena.get_node_or_null("Tint") if _arena != null else null
	if tint_rect != null:
		tint_rect.color = Color(1.0, 1.0, 1.0, 0.0)
	if _tactical_fx == null or snapshot.is_empty() or not _outcome.is_empty():
		scale = Vector2.ONE
		position = Vector2.ZERO
		for side in ["player", "enemy"]:
			if fighters.has(side):
				fighters[side].set_tactical_stance()
		return
	var reduced: bool = snapshot.get("reducedEffects", false)
	var time_s: float = _now / 1000.0
	var guard_state := {
		"player": bool(snapshot.get("playerGuarding", false)),
		"enemy": bool(snapshot.get("enemyGuarding", false)),
	}
	var guard_entry := {"player": 1.0, "enemy": 1.0}
	var telegraph_state := {
		"player": false,
		"enemy": bool(snapshot.get("enemyTelegraph", false)),
	}
	var counter_strength := {"player": 0.0, "enemy": 0.0}
	var counters: Array = []
	var attack_fx: Array = []
	var hit_fx: Array = []
	var skill_fx: Array = []
	var card_fx: Array = []
	var posture_breaks: Array = []
	var tag_assists: Array = []
	var highlights: Array = []
	var shake_power := 0.0
	var zoom_boost := 0.0
	var view := get_viewport_rect().size
	var zoom_focus := view * 0.5
	var has_custom_focus := false

	for cue in snapshot.cues:
		var elapsed: float = _now - float(cue.at)
		var duration: float = maxf(1.0, float(cue.duration))
		if elapsed < 0.0 or elapsed >= duration: continue
		var side: String = str(cue.get("side", ""))
		if not fighters.has(side) or _is_defeated(side): continue
		var cue_accent := _resolve_cue_accent(cue)
		var cue_rank: int = clampi(int(cue.get("rank", 1)), 1, 3)
		var cue_elem := str(cue.get("element", ""))
		var cue_arch := str(cue.get("animationArchetype", ""))
		var cue_combo: int = maxi(1, int(cue.get("comboChainStep", 1)))
		match str(cue.kind):
			"attack":
				# Tier 1 — Normal Attack telegraph glint + directional swing crescent so every attack reads clearly!
				var atk_p := clampf(elapsed / duration, 0.0, 1.0)
				var f_atk: Node2D = fighters[side]
				var atk_h: float = f_atk._base_height * absf(f_atk.scale.y)
				var facing_dir := 1.0 if side == "player" else -1.0
				if atk_p < 0.26:
					var wp := clampf(atk_p / 0.26, 0.0, 1.0)
					if not reduced:
						var pop := 1.0 + 0.22 * sin(wp * PI)
						f_atk.sprite.modulate = Color(pop, pop * 0.98, pop * 0.90, 1.0)
					attack_fx.append({
						"phase": "windup",
						"origin": _tactical_fx.to_local(f_atk.position + Vector2(facing_dir * atk_h * 0.14, -atk_h * 0.62)),
						"facing": facing_dir,
						"height": atk_h,
						"progress": wp,
					})
				elif atk_p >= 0.44 and atk_p < 0.70:
					var sp := clampf((atk_p - 0.44) / 0.26, 0.0, 1.0)
					attack_fx.append({
						"phase": "swing",
						"origin": _tactical_fx.to_local(f_atk.strike_origin()),
						"facing": facing_dir,
						"height": atk_h,
						"progress": sp,
					})
				if not cue_arch.is_empty() and atk_p >= 0.30 and atk_p <= 0.88:
					var target_side_a := "enemy" if side == "player" else "player"
					card_fx.append({
						"archetype": cue_arch,
						"caster": _tactical_fx.to_local(f_atk.position),
						"target": _tactical_fx.to_local(fighters[target_side_a].position),
						"facing": facing_dir,
						"height": fighters[target_side_a]._base_height * absf(fighters[target_side_a].scale.y),
						"progress": clampf((atk_p - 0.30) / 0.58, 0.0, 1.0),
						"rank": cue_rank,
						"combo_step": cue_combo,
						"hits": int(cue.get("hits", 1)),
						"element": cue_elem,
						"color": "#" + cue_accent.to_html(false),
					})
			"guard":
				guard_state[side] = true
				guard_entry[side] = clampf(elapsed / minf(400.0, duration), 0.0, 1.0)
			"telegraph":
				telegraph_state[side] = true
			"counter":
				var progress := clampf(elapsed / duration, 0.0, 1.0)
				var flash := 0.7 if reduced else sin(progress * PI)
				counter_strength[side] = maxf(float(counter_strength[side]), flash)
				var f: Node2D = fighters[side]
				counters.append({
					"side": side,
					"origin": _tactical_fx.to_local(f.position),
					"height": f._base_height * absf(f.scale.y),
					"progress": progress,
				})
			"posture-break":
				var pb_p := clampf(elapsed / duration, 0.0, 1.0)
				var f_pb: Node2D = fighters[side]
				var recoil_dir_pb := 1.0 if side == "enemy" else -1.0
				if not _hit_stop_seen.has(cue.id):
					_hit_stop_seen[cue.id] = true
					if _hit_stop_seen.size() > 128: _hit_stop_seen.erase(_hit_stop_seen.keys()[0])
					trigger_hit_stop(0.11, 0.04)
				if not _trauma_seen.has(cue.id):
					_trauma_seen[cue.id] = true
					if _trauma_seen.size() > 128: _trauma_seen.erase(_trauma_seen.keys()[0])
					add_camera_trauma(0.92)
				if not reduced:
					if pb_p < 0.22 and tint_rect != null:
						tint_rect.color = Color(1.0, 0.26, 0.22, (1.0 - pb_p / 0.22) * 0.36)
					var knock := 26.0 * (1.0 - pb_p) * sin(minf(pb_p * 5.0, 1.0) * PI * 0.5)
					f_pb.position = _homes[side] + Vector2(recoil_dir_pb * knock, 0.0)
					var flash_pb := 1.0 + 1.5 * maxf(0.0, 1.0 - pb_p / 0.35)
					f_pb.sprite.modulate = Color(flash_pb, flash_pb * 0.85, flash_pb * 0.65, 1.0)
					shake_power = maxf(shake_power, 15.5 * (1.0 - pb_p))
				posture_breaks.append({
					"side": side,
					"origin": _tactical_fx.to_local(f_pb.position),
					"height": f_pb._base_height * absf(f_pb.scale.y),
					"progress": pb_p,
				})
			"tag-assist":
				var ta_p := clampf(elapsed / duration, 0.0, 1.0)
				var target_side_ta := "enemy" if side == "player" else "player"
				var f_act: Node2D = fighters[side]
				var f_tgt_ta: Node2D = fighters[target_side_ta]
				var is_bonded: bool = bool(cue.get("bonded", false))
				if ta_p >= 0.38 and not _hit_stop_seen.has(cue.id):
					_hit_stop_seen[cue.id] = true
					if _hit_stop_seen.size() > 128: _hit_stop_seen.erase(_hit_stop_seen.keys()[0])
					trigger_hit_stop(0.075, 0.05)
				if ta_p >= 0.38 and not _trauma_seen.has(cue.id):
					_trauma_seen[cue.id] = true
					if _trauma_seen.size() > 128: _trauma_seen.erase(_trauma_seen.keys()[0])
					add_camera_trauma(0.62 if is_bonded else 0.46)
				if not reduced and ta_p >= 0.36 and ta_p <= 0.72:
					shake_power = maxf(shake_power, (11.0 if is_bonded else 7.5) * sin(clampf((ta_p - 0.36) / 0.36, 0.0, 1.0) * PI))
				tag_assists.append({
					"side": side,
					"active_pos": _tactical_fx.to_local(f_act.position),
					"target_pos": _tactical_fx.to_local(f_tgt_ta.position),
					"facing": 1.0 if side == "player" else -1.0,
					"height": f_tgt_ta._base_height * absf(f_tgt_ta.scale.y),
					"progress": ta_p,
					"bonded": is_bonded,
					"ally": str(cue.get("allyName", "")),
					"color": "#" + cue_accent.to_html(false),
				})
			"impact":
				var imp_p := clampf(elapsed / duration, 0.0, 1.0)
				var is_crit: bool = bool(cue.get("critical", false))
				var is_break_imp: bool = bool(cue.get("postureBroken", false))
				var is_ult_imp: bool = bool(cue.get("ultimateOverdrive", false))
				var has_vfx: bool = cue.has("vfx")
				var f_imp: Node2D = fighters[side]
				var attacker_side := "enemy" if side == "player" else "player"
				var recoil_dir := 1.0 if side == "enemy" else -1.0
				# Real-time hitstop + trauma camera shake fired ONCE per impact cue!
				if not _hit_stop_seen.has(cue.id):
					_hit_stop_seen[cue.id] = true
					if _hit_stop_seen.size() > 128: _hit_stop_seen.erase(_hit_stop_seen.keys()[0])
					if is_break_imp or is_ult_imp or cue_rank >= 3:
						trigger_hit_stop(0.115, 0.05)
					elif is_crit or cue_rank == 2 or cue_arch == "strike_heavy":
						trigger_hit_stop(0.075, 0.05)
					else:
						trigger_hit_stop(0.045, 0.06)
				if not _trauma_seen.has(cue.id):
					_trauma_seen[cue.id] = true
					if _trauma_seen.size() > 128: _trauma_seen.erase(_trauma_seen.keys()[0])
					if is_break_imp:
						add_camera_trauma(0.90)
					elif is_ult_imp or cue_rank >= 3:
						add_camera_trauma(0.80)
					elif is_crit or cue_rank == 2 or cue_arch == "strike_heavy":
						add_camera_trauma(0.56)
					else:
						add_camera_trauma(0.34)
				if not reduced and imp_p < 0.40:
					var flash_w := 1.0 + (1.55 if is_crit or is_break_imp or cue_rank >= 3 or has_vfx else 0.95) * (1.0 - imp_p / 0.40)
					f_imp.sprite.modulate = Color(flash_w, flash_w, flash_w, 1.0)
					var knock_amp := 26.0 if is_break_imp or is_ult_imp or cue_rank >= 3 else (20.0 if is_crit or cue_rank == 2 or has_vfx else 13.0)
					var recoil_px := knock_amp * sin((imp_p / 0.40) * PI)
					f_imp.position = _homes[side] + Vector2(recoil_dir * recoil_px, 0.0)
					shake_power = maxf(shake_power, (13.5 if is_break_imp or cue_rank >= 3 else (10.5 if is_crit or cue_rank == 2 or has_vfx else 5.8)) * (1.0 - imp_p / 0.40))
				# ALWAYS emit crisp comic hit-spark impact FX even on normal non-crit attacks!
				hit_fx.append({
					"target": _tactical_fx.to_local(f_imp.position),
					"dir": recoil_dir,
					"height": f_imp._base_height * absf(f_imp.scale.y),
					"progress": imp_p,
					"critical": is_crit or cue_rank >= 3,
				})
				if is_break_imp:
					posture_breaks.append({
						"side": side,
						"origin": _tactical_fx.to_local(f_imp.position),
						"height": f_imp._base_height * absf(f_imp.scale.y),
						"progress": imp_p,
					})
				if has_vfx or is_crit:
					skill_fx.append({
						"vfx": str(cue.get("vfx", "slash")),
						"color": "#" + cue_accent.to_html(false),
						"target": _tactical_fx.to_local(f_imp.position),
						"caster": _tactical_fx.to_local(fighters[attacker_side].position),
						"height": f_imp._base_height * absf(f_imp.scale.y),
						"progress": imp_p,
						"ultimate": is_ult_imp,
						"hits": int(cue.get("hits", 1)),
					})
			"skill", "ultimate":
				var is_ult := str(cue.kind) == "ultimate" or bool(cue.get("ultimateOverdrive", false)) or cue_arch == "ultimate_overdrive"
				var target_side := "enemy" if side == "player" else "player"
				var f_caster: Node2D = fighters[side]
				var f_target: Node2D = fighters[target_side]
				var caster_h: float = f_caster._base_height * absf(f_caster.scale.y)
				var intro_ms := maxf(0.0, float(cue.get("introMs", 0.0)))
				if intro_ms > 0.0 and elapsed < intro_ms:
					# Phase 1: Dramatic Arena Dim + Focused Crimson/Gold Spotlight Zoom-In on Grounded Attacker
					var hl_p := clampf(elapsed / intro_ms, 0.0, 1.0)
					var env := 0.9 if reduced else clampf(sin(minf(hl_p * 5.2, 1.0) * PI * 0.5) * (1.0 - maxf(0.0, (hl_p - 0.92) / 0.08)), 0.0, 1.0)
					if tint_rect != null:
						if is_ult and not reduced and hl_p >= 0.87 and hl_p < 0.94:
							tint_rect.color = Color(1.0, 0.96, 0.82, 0.72)
						else:
							tint_rect.color = Color(0.08, 0.015, 0.02, (0.66 if is_ult else 0.40) * env)
					f_target.sprite.modulate = Color(0.46, 0.42, 0.42, 1.0)
					if f_target.companion != null:
						f_target.companion.sprite.modulate = Color(0.46, 0.42, 0.42, 1.0)
					var glow_pulse := 1.0 + (0.38 if is_ult else 0.24) * (0.85 if reduced else (0.55 + 0.45 * sin(time_s * (15.0 if is_ult else 11.0))))
					var glow_col := Color(glow_pulse, glow_pulse * 0.96, glow_pulse * 0.84, 1.0)
					f_caster.sprite.modulate = glow_col
					if f_caster.companion != null:
						f_caster.companion.sprite.modulate = glow_col
					if not reduced:
						var swell := (0.065 if is_ult else 0.036) * env
						f_caster.active_actor().set_dash_pose(-0.04 * env if is_ult else 0.0, Vector2(1.0 + swell * 0.8, 1.0 + swell))
						var zoom_target := (0.44 if is_ult else 0.26) * env * (0.84 + 0.16 * hl_p)
						if zoom_target > zoom_boost:
							zoom_boost = zoom_target
							var side_bias := -view.x * 0.055 if side == "player" else view.x * 0.055
							zoom_focus = Vector2(
								clampf(f_caster.position.x + side_bias, view.x * 0.14, view.x * 0.86),
								clampf(f_caster.position.y - caster_h * 0.50, view.y * 0.22, view.y * 0.76)
							)
							has_custom_focus = true
						if hl_p >= 0.72:
							shake_power = maxf(shake_power, (5.5 if is_ult else 2.6) * ((hl_p - 0.72) / 0.28))
					highlights.append({
						"side": side,
						"origin": _tactical_fx.to_local(f_caster.position),
						"height": caster_h,
						"progress": hl_p,
						"ultimate": is_ult,
						"color": "#" + cue_accent.to_html(false),
						"view": view,
					})
					if _title.text.is_empty() and cue.has("moveName"):
						_title.text = str(cue.moveName).to_upper()
						_title.modulate.a = 0.0
				else:
					# Phase 2: Grounded Archetype / Overdrive Finisher Execution & Procedural VFX!
					var strike_elapsed := elapsed - intro_ms
					var strike_dur := maxf(1.0, duration - intro_ms)
					var sk_p := clampf(strike_elapsed / strike_dur, 0.0, 1.0)
					var effective_arch := cue_arch
					if effective_arch.is_empty():
						effective_arch = "ultimate_overdrive" if is_ult else ("strike_heavy" if cue_rank >= 3 else "strike_light")
					var is_self_cast := effective_arch in ["stance_aura", "guard_barrier", "support_pulse", "debuff_hex"]
					if is_ult and not reduced and tint_rect != null:
						if sk_p >= 0.50 and sk_p < 0.58:
							tint_rect.color = Color(1.0, 0.94, 0.78, (1.0 - (sk_p - 0.50) / 0.08) * 0.58)
						elif intro_ms > 0.0 and sk_p < 0.08:
							tint_rect.color = Color(1.0, 0.90, 0.72, (1.0 - sk_p / 0.08) * 0.34)
					if is_ult and not reduced:
						zoom_boost = maxf(zoom_boost, 0.14 * sin(sk_p * PI))
					elif not reduced and not is_self_cast:
						zoom_boost = maxf(zoom_boost, (0.09 if cue_rank >= 3 else 0.05) * sin(sk_p * PI))
					var fx_start := 0.08 if is_self_cast else (0.18 if effective_arch == "ranged_burst" else 0.28)
					var fx_end := 0.94 if is_self_cast else 0.92
					if sk_p >= fx_start and sk_p <= fx_end:
						var fx_p := clampf((sk_p - fx_start) / maxf(0.01, fx_end - fx_start), 0.0, 1.0)
						card_fx.append({
							"archetype": effective_arch,
							"caster": _tactical_fx.to_local(f_caster.position),
							"target": _tactical_fx.to_local(f_target.position),
							"facing": 1.0 if side == "player" else -1.0,
							"height": (caster_h if is_self_cast else f_target._base_height * absf(f_target.scale.y)),
							"progress": fx_p,
							"rank": 3 if is_ult else cue_rank,
							"combo_step": cue_combo,
							"hits": int(cue.get("hits", 3 if is_ult else 1)),
							"element": cue_elem,
							"color": "#" + cue_accent.to_html(false),
						})
						if cue.has("vfx"):
							skill_fx.append({
								"vfx": str(cue.get("vfx", "burst" if is_ult else "slash")),
								"color": "#" + cue_accent.to_html(false),
								"target": _tactical_fx.to_local(f_target.position),
								"caster": _tactical_fx.to_local(f_caster.position),
								"height": f_target._base_height * absf(f_target.scale.y),
								"progress": fx_p,
								"ultimate": is_ult,
								"hits": int(cue.get("hits", 1)),
							})
						if not reduced and not is_self_cast:
							var rank_shake := 16.5 if is_ult else (13.5 if cue_rank >= 3 else (10.5 if cue_rank == 2 else 7.8))
							shake_power = maxf(shake_power, rank_shake * sin(fx_p * PI))

	# Dynamic trauma-squared smooth sine camera shake & spotlight focus zoom (resets cleanly to identity when idle)
	var trauma_shake := _cam_trauma * _cam_trauma
	if not reduced and (trauma_shake > 0.002 or shake_power > 0.1 or zoom_boost > 0.002):
		var z := 1.0 + zoom_boost
		var sx := CAM_MAX_OFFSET.x * trauma_shake * sin(_cam_shake_t * 1.7) + sin(_now * 0.075) * shake_power * 0.65
		var sy := CAM_MAX_OFFSET.y * trauma_shake * sin(_cam_shake_t * 2.3) + cos(_now * 0.092) * shake_power * 0.35
		var pivot := zoom_focus if has_custom_focus else (view * 0.5)
		scale = Vector2(z, z)
		var target_pos := (view * 0.5) - pivot * z
		# Keep zoomed viewport tightly inside stage bounds so edges never reveal black bars
		position = Vector2(
			clampf(target_pos.x, view.x * (1.0 - z), 0.0),
			clampf(target_pos.y, view.y * (1.0 - z), 0.0)
		) + Vector2(sx, sy)
	else:
		scale = Vector2.ONE
		position = Vector2.ZERO

	var guards: Array = []
	var telegraphs: Array = []
	var staggers: Array = []
	var sleeps: Array = []
	var glints: Array = []
	var stagger_state := {
		"player": bool(snapshot.get("playerPostureBroken", false)),
		"enemy": bool(snapshot.get("enemyPostureBroken", false)),
	}
	for side in ["player", "enemy"]:
		if _is_defeated(side):
			fighters[side].set_tactical_stance()
			continue
		var f: Node2D = fighters[side]
		var g_val := 1.0 if guard_state[side] else 0.0
		var t_val := 1.0 if telegraph_state[side] else 0.0
		var c_val := float(counter_strength[side])
		f.set_tactical_stance(g_val, t_val, c_val, time_s, reduced)
		var f_height: float = f._base_height * absf(f.scale.y)
		if stagger_state[side]:
			if not reduced:
				var wobble := sin(time_s * 16.0) * 4.0
				f.position = f.position + Vector2(wobble, 0.0)
				f.sprite.modulate = f.sprite.modulate.lerp(Color(1.0, 0.62, 0.50, 1.0), 0.38)
			staggers.append({
				"side": side,
				"origin": _tactical_fx.to_local(f.position),
				"height": f_height,
			})
		if guard_state[side]:
			guards.append({
				"side": side,
				"origin": _tactical_fx.to_local(f.position),
				"facing": 1.0 if side == "player" else -1.0,
				"height": f_height,
				"entry": float(guard_entry[side]),
			})
		if telegraph_state[side]:
			telegraphs.append({
				"side": side,
				"origin": _tactical_fx.to_local(f.position),
				"height": f_height,
			})
		if f.current_action() == "sleep":
			sleeps.append({
				"side": side,
				"origin": _tactical_fx.to_local(f.position),
				"height": f_height,
			})
		if f.current_action() == "idle_alt":
			var alt_anim: Dictionary = f._animations.get("idle_alt", {})
			var cf: int = int(alt_anim.get("catch_frame", 15))
			var cur_f: int = f.current_frame()
			if cur_f == cf or cur_f == cf + 1:
				var cp: Array = alt_anim.get("catch_point", [18.0, -62.5])
				var gpos: Vector2 = _tactical_fx.to_local(f.sprite.global_position + Vector2(float(cp[0]), float(cp[1])) * f.scale)
				glints.append({
					"side": side,
					"origin": gpos,
					"frame_offset": cur_f - cf,
					"height": f_height,
				})

	if not highlights.is_empty() or not guards.is_empty() or not telegraphs.is_empty() or not counters.is_empty() or not _ranged_shots.is_empty() or not sleeps.is_empty() or not glints.is_empty() or not attack_fx.is_empty() or not hit_fx.is_empty() or not skill_fx.is_empty() or not card_fx.is_empty() or not posture_breaks.is_empty() or not staggers.is_empty() or not tag_assists.is_empty():
		_tactical_fx.present({
			"highlights": highlights,
			"guards": guards,
			"telegraphs": telegraphs,
			"counters": counters,
			"ranged_shots": _ranged_shots.duplicate(),
			"sleeps": sleeps,
			"glints": glints,
			"attack_fx": attack_fx,
			"hit_fx": hit_fx,
			"skill_fx": skill_fx,
			"card_fx": card_fx,
			"posture_breaks": posture_breaks,
			"staggers": staggers,
			"tag_assists": tag_assists,
			"time_s": time_s,
			"reduced": reduced,
		})

func _apply_tactical_badges() -> void:
	if not _badge.text.is_empty() or not _outcome.is_empty() or _tactical_fx == null or _tactical_fx.frame.is_empty():
		return
	var posture_breaks: Array = _tactical_fx.frame.get("posture_breaks", [])
	if not posture_breaks.is_empty():
		_badge.text = "ROTTO!"
		return
	var tag_assists: Array = _tactical_fx.frame.get("tag_assists", [])
	if not tag_assists.is_empty():
		_badge.text = "ATTACCO LEGATO!" if bool(tag_assists[0].get("bonded", false)) else "ASSIST!"
		return
	var counters: Array = _tactical_fx.frame.get("counters", [])
	if not counters.is_empty():
		_badge.text = "CONTRATTACCO!"
		return
	var telegraphs: Array = _tactical_fx.frame.get("telegraphs", [])
	if not telegraphs.is_empty():
		_badge.text = "⚠ CARICA LETALE"

func _sample_passive_fx() -> void:
	if _passive_fx == null or snapshot.is_empty(): return
	var fx_events: Array = []
	for cue in snapshot.cues:
		var visual := ""
		var passive_id := ""
		if cue.get("passive") == "michele-il-terzo":
			visual = "surge"; passive_id = "michele-il-terzo"
		elif cue.kind == "founder":
			visual = "ward"; passive_id = "michele-fondatore"
		elif cue.kind == "regen":
			visual = "siphon"; passive_id = "ugo-regen"
		elif cue.kind == "jackpot":
			visual = "growth"; passive_id = "ugo-jackpot"
		elif cue.kind == "marco-ira":
			visual = "surge"; passive_id = "marco-ira"
		if not visual.is_empty():
			fx_events.append({
				"id": cue.id,
				"at": cue.at,
				"duration": minf(900.0, float(cue.duration)),
				"visual": visual,
				"passive_id": passive_id,
			})
	_passive_fx.sample_events(fx_events, _now, snapshot.get("reducedEffects", false))

func _present_marco_ira(side: String, elapsed: float, duration: float) -> void:
	var react_ms := minf(1500.0, duration * 0.5085)
	var throw_ms := maxf(1.0, duration - react_ms)
	if elapsed < react_ms:
		fighters[side].sample_action("skill_ira_react", elapsed, react_ms)
		return
	var throw_elapsed := elapsed - react_ms
	fighters[side].sample_action("skill_ira_throw", throw_elapsed, throw_ms)
	# Spawn empty pot projectile cleanly on frame 8-9 of skill_ira_throw (~8.5/24) and spin toward target.
	var release_ms := throw_ms * (8.5 / 24.0)
	var flight_ms := 507.0
	var target := "enemy" if side == "player" else "player"
	if throw_elapsed >= release_ms and throw_elapsed <= release_ms + flight_ms and _ensure_marco_pot():
		var flight := clampf((throw_elapsed - release_ms) / flight_ms, 0.0, 1.0)
		var start_pos: Vector2 = _homes[side] + Vector2(57.0, -98.0) * fighters[side].scale
		var end_pos: Vector2 = _homes[target] + Vector2(0.0, -68.0) * fighters[target].scale
		var arc := Vector2(0.0, -sin(flight * PI) * 22.0 * absf(fighters[side].scale.y))
		_pot_projectile.position = start_pos.lerp(end_pos, flight) + arc
		_pot_projectile.rotation_degrees = flight * 720.0 * (1.0 if side == "player" else -1.0)
		_pot_projectile.scale = Vector2.ONE * absf(fighters[side].scale.y) * 0.19
		_pot_projectile.modulate = Color.WHITE
		_pot_projectile.show()
	elif throw_elapsed > release_ms + flight_ms and throw_elapsed < release_ms + flight_ms + 190.0:
		var impact_t := clampf((throw_elapsed - release_ms - flight_ms) / 190.0, 0.0, 1.0)
		var origin: Vector2 = _homes[target] + Vector2(0.0, -68.0) * fighters[target].scale
		_duo_fx.present({"kind":"impact","origin":_duo_fx.to_local(origin),"member":0,"strength":1.0-impact_t,"size":clampf(absf(fighters[side].scale.x),0.6,1.4),"reduced":snapshot.get("reducedEffects",false)})

func _present_marco_ko_fallback() -> void:
	for side in _marco_ko_at.keys():
		if not _is_defeated(side): continue
		var ko_elapsed := _now - float(_marco_ko_at[side])
		if ko_elapsed < 0.0: continue
		if ko_elapsed < 180.0:
			var flash := 1.0 - ko_elapsed / 180.0
			fighters[side].sprite.modulate = Color(1.0 + 2.0 * flash, 1.0 + 2.0 * flash, 1.0 + 2.0 * flash, 1.0)
		if ko_elapsed < 650.0 and not _pot_projectile.visible and _ensure_marco_pot():
			var drop := clampf(ko_elapsed / 650.0, 0.0, 1.0)
			var dir := -1.0 if side == "player" else 1.0
			var start_pos: Vector2 = _homes[side] + Vector2(0.0, -64.0) * absf(fighters[side].scale.y)
			var end_pos: Vector2 = _homes[side] + Vector2(dir * 52.0, -10.0) * absf(fighters[side].scale.y)
			var arc := Vector2(0.0, -sin(drop * PI) * 28.0 * absf(fighters[side].scale.y))
			_pot_projectile.position = start_pos.lerp(end_pos, drop) + arc
			_pot_projectile.rotation_degrees = drop * 320.0 * dir
			_pot_projectile.scale = Vector2.ONE * absf(fighters[side].scale.y) * 0.18
			_pot_projectile.modulate = Color(1.0, 1.0, 1.0, 1.0 - smoothstep(0.65, 1.0, drop))
			_pot_projectile.show()

func _present_antonio_canine() -> void:
	if _canine == null: return
	if _player_card != "Antonio Marino" or _is_defeated("player"):
		_canine.hide()
		return
	var player_pose: Dictionary = _pose_cues.get("player",{})
	# The entrance atlas already contains both characters. The separate dog takes over after it ends.
	if player_pose.get("kind") == "canine-entry":
		_canine.hide()
		return
	var elapsed := _now - float(_attack.get("at",0))
	var duration := float(_attack.get("duration",0))
	var striking: bool = _attack.get("passive") == "rinforzi-canini" and elapsed >= 0 and elapsed < duration
	if not striking and (not snapshot.get("canineActive",false) or not _outcome.is_empty()):
		_canine.hide()
		if player_pose.is_empty() and fighters.player._kind == "reinforced": fighters.player.finish_sampled_action()
		return
	if player_pose.is_empty(): fighters.player.sample_action("reinforced",0,1)
	_canine.scale = fighters.player.scale
	var profile: Dictionary = _meta.fighters.antonio_dog
	var home: Vector2 = _homes.player + Vector2(float(profile.home_offset),float(profile.home_baseline))*_canine.scale
	_canine.position = home
	_canine.show()
	if not striking:
		_canine.finish_sampled_action()
		return
	var t := elapsed/duration
	var arrival := smoothstep(0.1,0.55,t)
	var returning := smoothstep(0.62,0.98,t)
	var target: Vector2 = _homes.enemy + fighters.enemy.contact_offset() - Vector2(_canine.strike_reach()*_canine.scale.x,0)
	_canine.position = home.lerp(target,arrival*(1.0-returning))
	var progress := 0.5*t/0.55 if t <= 0.55 else 0.5+0.5*(t-0.55)/0.45
	_canine.sample_action("attack",progress*duration,duration)

func _show_aura(index: int, opacity: float) -> void:
	_aura.texture = _effect_textures.transformation_aura[index]
	_aura.scale = fighters.player.scale * 1.05
	_aura.position = _homes.player + Vector2(0,-78)*float(_meta.michele_original.coordinate_scale)*fighters.player.scale
	_aura.modulate.a = opacity
	_aura.show()

func _is_defeated(side: String) -> bool:
	return (_outcome=="victory" and side=="enemy") or (_outcome=="defeat" and side=="player")

func _exit_tree() -> void:
	if _hit_stop_active:
		_hit_stop_id += 1
		_hit_stop_active = false
		Engine.time_scale = 1.0
	if _window != null: _window.removeEventListener("message",_listener)
