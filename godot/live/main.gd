extends Control
## Read-only host presentation. No combat resolver, RNG, rewards, storage or audio.
signal summary_changed(text: String)
const Arena = preload("res://battle/arena.tscn")
const PassiveFx = preload("res://battle/passive_fx.gd")
const MICHELE_BRUNO_MANIFEST := "res://assets/illustrated-cast/michele-bruno.json"
const ANTONIO_MANIFEST := "res://assets/illustrated-cast/antonio.json"
## Heavy player fighters stream on demand from packs/<id>.pck. Mario, Matteo, maps, fonts and scripts stay in index.pck.
const FIGHTER_PACKS := {
	"michele_base": {"id": "michele", "probe": "res://assets/battle/michele-original/base-idle.png"},
	"michele_ss3": {"id": "michele", "probe": "res://assets/battle/michele-original/base-idle.png"},
	"ugo": {"id": "ugo", "probe": "res://assets/illustrated-duo/ugo-idle.png"},
	"antonio": {"id": "antonio", "probe": "res://assets/illustrated-cast/antonio/antonio-idle.png"},
	"duo_michele": {"id": "michele_bruno", "probe": "res://assets/illustrated-cast/michele-bruno/michele-idle.png"},
}
const PACK_PROBES := {
	"michele": "res://assets/battle/michele-original/base-idle.png",
	"ugo": "res://assets/illustrated-duo/ugo-idle.png",
	"antonio": "res://assets/illustrated-cast/antonio/antonio-idle.png",
	"michele_bruno": "res://assets/illustrated-cast/michele-bruno/michele-idle.png",
}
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
var _attack: Dictionary = {}
var _pose_cues: Dictionary = {}
var _homes: Dictionary = {}
var _window
var _callback
var _listener
var _outcome := ""
var _player_key := ""
var _enemy_key := "matteo"
var _aura: Sprite2D
var _blast: Sprite2D
var _beam: Sprite2D
var _beam_tail: Sprite2D
var _effect_textures: Dictionary = {}
var _founder_cue: Dictionary = {}
var _duo_fx: Node2D
var _motion_fx: Node2D
var _response_seen: Dictionary = {}
var _canine: Node2D
var _passive_fx: Node2D
var _loaded_packs: Dictionary = {}
var _prepared_packs: Dictionary = {}
var _loading_pack := ""
var _pending_packet: Dictionary = {}
var _pack_http: HTTPRequest

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	preload("res://battle/illustrated_cast.gd").apply_to(_meta)
	_arena = Arena.instantiate()
	add_child(_arena)
	fighters = {"player":_arena.get_node("Player"),"enemy":_arena.get_node("Enemy")}
	fighters.enemy.configure(_meta.fighters.matteo)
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
	_passive_fx = PassiveFx.new()
	_passive_fx.z_index = 4
	_arena.add_child(_passive_fx)
	# Local/headless runs already contain every pack: prepare them at once, exactly like the full bundle.
	# The web build ships only index.pck, so probes fail there and fighters stream in on demand.
	for pack_id in PACK_PROBES:
		if ResourceLoader.exists(PACK_PROBES[pack_id]):
			_loaded_packs[pack_id] = true
			_prepare_pack(pack_id)
	if _prepared_packs.get("ugo",false):
		fighters.player.configure(_meta.fighters.ugo)
		fighters.player.add_partner(_meta.fighters.cesarini)
		_player_key = "ugo"
	layout_for_size(get_viewport_rect().size)
	_arena.hide()
	if OS.has_feature("web"):
		session = str(JavaScriptBridge.eval("decodeURIComponent(location.hash.slice(1))"))
		_window = JavaScriptBridge.get_interface("window")
		_callback = JavaScriptBridge.create_callback(_message)
		JavaScriptBridge.eval("window.__installLiveBattle=function(callback){const listener=e=>{if(e.source===parent&&e.origin===location.origin)callback(e)};addEventListener('message',listener);return listener}")
		_listener = _window.__installLiveBattle(_callback)
		JavaScriptBridge.eval("parent.postMessage({protocol:1,type:'ready',session:"+JSON.stringify(session)+"},location.origin)")

func _ensure_michele_effects() -> void:
	for effect_name in ["transformation_aura","ki_blast","kamehameha"]:
		if _effect_textures.has(effect_name) or not _meta.effects.has(effect_name): continue
		var info: Dictionary = _meta.effects[effect_name]
		var texture: Texture2D = load(info.texture)
		if texture == null: continue
		var textures: Array = []
		for frame in info.frames:
			var atlas := AtlasTexture.new()
			atlas.atlas = texture
			atlas.region = Rect2(frame.region[0],frame.region[1],frame.region[2],frame.region[3])
			textures.append(atlas)
		_effect_textures[effect_name] = textures

func _read_manifest(path: String) -> Dictionary:
	if not FileAccess.file_exists(path): return {}
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(path))
	return parsed if parsed is Dictionary else {}

## Merge a pack's manifests only after its files are mounted. Idempotent and presentation-only.
func _prepare_pack(pack_id: String) -> bool:
	if _prepared_packs.get(pack_id,false): return true
	match pack_id:
		"michele":
			if not FileAccess.file_exists("res://assets/battle/michele-original/manifest.json"): return false
			preload("res://battle/illustrated_michele.gd").apply_to(_meta)
			_ensure_michele_effects()
			var origin: Array = _meta.effects.ki_blast.origin
			_blast.offset = -Vector2(origin[0],origin[1])
		"ugo":
			if not FileAccess.file_exists("res://assets/illustrated-duo/manifest.json"): return false
			preload("res://battle/illustrated_duo.gd").apply_to(_meta)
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
		_:
			return false
	_prepared_packs[pack_id] = true
	return true

func _pack_ready(player_key: String) -> bool:
	if not FIGHTER_PACKS.has(player_key): return true
	var spec: Dictionary = FIGHTER_PACKS[player_key]
	var pack_id: String = spec.id
	if not _loaded_packs.get(pack_id, false):
		if not ResourceLoader.exists(spec.probe): return false
		_loaded_packs[pack_id] = true
	return _prepare_pack(pack_id)

func _request_fighter_pack(pack_id: String, packet: Dictionary) -> void:
	_pending_packet = packet.duplicate(true)
	var s: Dictionary = packet.snapshot
	var stage: Dictionary = s.get("scene",{"zoneId":"foresta","isBoss":false})
	if _arena.show_scene(stage.zoneId,stage.isBoss,"normal"):
		layout_for_size(get_viewport_rect().size)
	fighters.player.hide()
	_arena.show()
	_badge.text = "CARICAMENTO COMBATTENTE…"
	if not _loading_pack.is_empty(): return
	if not OS.has_feature("web"):
		_notify_pack_error()
		return
	_loading_pack = pack_id
	if _pack_http == null:
		_pack_http = HTTPRequest.new()
		_pack_http.download_chunk_size = 4194304
		_pack_http.request_completed.connect(_on_pack_loaded)
		add_child(_pack_http)
	var url := str(JavaScriptBridge.eval("new URL('packs/' + " + JSON.stringify(pack_id) + " + '.pck', location.href).href"))
	if _pack_http.request(url) != OK:
		_loading_pack = ""
		_notify_pack_error()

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
	_loaded_packs[pack_id] = true
	if not _prepare_pack(pack_id):
		_notify_pack_error()
		return
	if not _pending_packet.is_empty():
		var pending := _pending_packet
		_pending_packet = {}
		if not accept_packet(pending): _notify_pack_error()

func _notify_pack_error() -> void:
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
	var is_michele_bruno: bool = player_name == "Michele e Bruno"
	if not player_name in ["Ugo e Cesarini","Michele Castaldo","Antonio Marino","Michele e Bruno"] or not s.enemy.get("name") in ["Matteo Iazzetta","Mario Postongino"]: return false
	var form = s.get("playerForm","base")
	if not form in ["base","charging","ssj3"]: return false
	var is_michele: bool = s.player.name == "Michele Castaldo"
	var is_antonio: bool = s.player.name == "Antonio Marino"
	if not is_michele and form != "base": return false
	if s.has("canineActive") and (not is_antonio or not s.canineActive is bool): return false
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
		if not cue.get("kind") in ["attack","skill","impact","transformation","founder","canine-entry","dice","hit","crit","regen","domain","slot","jackpot","coin","death","pulse"]: return false
		if cue.kind in ["attack","skill","impact","transformation","founder"] and not cue.get("side") in ["player","enemy"]: return false
		if cue.kind in ["transformation","founder"] and (not is_michele or cue.side != "player"): return false
		if cue.kind == "canine-entry" and (not is_antonio or cue.get("side") != "player"): return false
		if cue.has("passive"):
			if not cue.passive is String: return false
			if cue.kind != "attack" or cue.side != "player": return false
			if not ((is_michele and cue.passive == "michele-il-terzo") or (is_antonio and cue.passive == "rinforzi-canini")): return false
		if cue.has("heads") and not cue.heads is bool: return false
		if cue.has("result") and (cue.kind != "slot" or is_michele or not cue.result in ["miss","pair","jackpot"]): return false
		if cue.kind == "slot":
			if not cue.get("reels") is Array or cue.reels.size()!=3: return false
			for digit in cue.reels:
				if not (digit is int or digit is float) or not is_finite(float(digit)) or digit!=floorf(float(digit)) or digit < -1 or digit>9: return false
		if cue.kind == "dice":
			var face = cue.get("face")
			if not (face is int or face is float) or face!=floorf(float(face)) or face<1 or face>6: return false
	var player_key: String = ("michele_ss3" if form == "ssj3" else "michele_base") if is_michele else "ugo"
	if is_antonio: player_key = "antonio"
	if is_michele_bruno: player_key = "duo_michele"
	if not _pack_ready(player_key):
		_request_fighter_pack(FIGHTER_PACKS[player_key].id, packet)
		return true
	if not _meta.fighters.has(player_key) or (is_antonio and not _meta.fighters.has("antonio_dog")) or (is_michele_bruno and not (_meta.fighters.has("duo_michele") and _meta.fighters.has("duo_bruno"))): return false
	_revision = int(revision)
	snapshot = s.duplicate(true)
	_now = float(now)
	_host_paused = s.paused
	if player_key != _player_key:
		fighters.player.clear_partner()
		fighters.player.configure(_meta.fighters[player_key])
		fighters.player.show()
		if player_key == "ugo": fighters.player.add_partner(_meta.fighters.cesarini)
		if is_michele_bruno: fighters.player.add_partner(_meta.fighters.duo_bruno,"Bruno")
		if is_antonio and _canine == null:
			_canine = preload("res://battle/fighter.tscn").instantiate()
			_arena.add_child(_canine)
			_canine.configure(_meta.fighters.antonio_dog)
			_canine.hide()
		_player_key = player_key
		_pose_cues.erase("player")
		_attack = {}
		layout_for_size(get_viewport_rect().size)
	var enemy_key: String = "mario" if s.enemy.name == "Mario Postongino" else "matteo"
	if enemy_key != _enemy_key:
		fighters.enemy.configure(_meta.fighters[enemy_key])
		_enemy_key = enemy_key
		_pose_cues.erase("enemy")
		_attack = {}
		layout_for_size(get_viewport_rect().size)
	set_hidden(_hidden)
	_arena.show()
	var stage: Dictionary = s.get("scene",{"zoneId":"foresta","isBoss":false})
	if _arena.show_scene(stage.zoneId,stage.isBoss,s.phase if s.outcome.is_empty() else "normal"):
		layout_for_size(get_viewport_rect().size)
	_start_cues()
	if s.outcome != _outcome:
		_outcome = s.outcome
		if _outcome in ["victory","defeat"]:
			var defeated := "enemy" if _outcome=="victory" else "player"
			_pose_cues.erase(defeated)
			if defeated == "player" and _player_key == "duo_michele":
				fighters.player.position = _homes.player
				fighters.player.apply_travel(_homes.player,0)
			fighters[defeated].play_action("defeat",{})
	_draw_cues()
	summary_changed.emit("%s %d/%d HP; %s %d/%d HP; %s; %s" % [s.player.name,s.player.hp,s.player.maxHp,s.enemy.name,s.enemy.hp,s.enemy.maxHp,s.phase,s.outcome])
	return true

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
		if cue.kind in ["attack","skill","transformation","canine-entry"]:
			if cue.kind == "transformation" and form != "charging": continue
			_pose_cues[side] = cue.duplicate()
			if cue.kind == "attack":
				fighters[side].begin_attack()
				_attack = cue.duplicate()
		elif cue.kind == "impact" and not (side == "player" and form == "charging"): _pose_cues[side] = cue.duplicate()
		elif cue.kind == "founder": _founder_cue = cue.duplicate()
		elif cue.kind == "death":
			_pose_cues.erase("player")
			fighters.player.play_action("defeat",{})
		elif cue.kind == "domain":
			_pose_cues.player = cue.duplicate()
	_start_responses()

func _start_responses() -> void:
	if _player_key != "ugo" or _is_defeated("player"): return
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
		var cap := AtlasTexture.new()
		cap.atlas = frame
		cap.region = Rect2(0,0,125,180)
		_beam.texture = cap
		var shaft := AtlasTexture.new()
		shaft.atlas = frame
		shaft.region = Rect2(125,0,101,180)
		_beam_tail.texture = shaft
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
	var height: float = minf(minf(230,view.y*0.55),maxf(1,view.x-28)/width_per_height)
	for side in fighters:
		_homes[side] = Vector2(view.x*(0.25 if side=="player" else 0.75),ground)
		fighters[side].set_display_height(height)
	_homes.player.x = maxf(_homes.player.x,8-player_bounds.x*fighters.player.scale.x)
	var enemy_minimum: float = _homes.player.x+player_bounds.y*fighters.player.scale.x+12-enemy_bounds.x*fighters.enemy.scale.x
	_homes.enemy.x = minf(maxf(_homes.enemy.x,enemy_minimum),view.x-8-enemy_bounds.y*fighters.enemy.scale.x)
	for side in fighters: fighters[side].position = _homes[side]
	_title.position = Vector2(0,view.y*0.02)
	_title.size = Vector2(view.x,view.y*0.30)
	_title.add_theme_font_size_override("font_size",int(clampf(view.y*0.10,20,44)))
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

func _process(delta: float) -> void:
	if snapshot.is_empty() or _hidden or _host_paused: return
	_now += minf(delta,0.1)*1000
	_draw_cues()

func _draw_cues() -> void:
	_start_cues()
	_duo_fx.present({})
	_motion_fx.clear_frame()
	_badge.text = ""
	_title.text = ""
	_aura.hide()
	_blast.hide()
	_beam.hide()
	_beam_tail.hide()
	for side in _pose_cues.keys():
		var pose: Dictionary = _pose_cues[side]
		var elapsed := _now-float(pose.at)
		if elapsed>=float(pose.duration):
			fighters[side].finish_sampled_action()
			_pose_cues.erase(side)
			continue
		var action: String = "kamehameha" if pose.get("passive") == "michele-il-terzo" else "hit" if pose.kind == "impact" else pose.kind
		if pose.kind == "canine-entry": action = "rinforzi"
		if pose.get("passive") == "rinforzi-canini": action = "reinforced"
		if pose.kind == "attack" and not pose.has("passive") and not (side=="player" and _player_key=="michele_ss3"):
			# Run into a planted wind-up, strike, contact hold, then recover.
			var t := elapsed/maxf(1,float(pose.duration))
			var progress := 0.5*clampf((t-0.4)/0.15,0,1) if t<0.55 else 0.5 if t<0.585 else 0.5+0.499*clampf((t-0.585)/0.115,0,1)
			var animation: Dictionary = fighters[side].active_actor()._animations.get("attack",{})
			if animation.get("rhythm","") == "three-pats":
				progress = clampf((t-0.40)/0.30,0,0.999)
			elapsed = progress*float(pose.duration)
		elif pose.kind == "attack" and not pose.has("passive") and side=="player" and _player_key=="michele_ss3":
			var t := elapsed/maxf(1,float(pose.duration))
			var progress := lerpf(0,7.0/24.0,clampf(t/0.28,0,1)) if t<0.28 else lerpf(7.0/24.0,14.0/24.0,clampf((t-0.28)/0.54,0,1)) if t<0.82 else lerpf(14.0/24.0,0.999,clampf((t-0.82)/0.18,0,1))
			elapsed = progress*float(pose.duration)
		# Hit frame0 is the unchanged guard; show the first visible flinch at contact.
		var profile: Dictionary = _meta.fighters[_player_key if side=="player" else _enemy_key]
		var hit_start: int = profile.get("hit_start_frame",1)
		fighters[side].sample_action(action,elapsed,float(pose.duration),hit_start if pose.kind=="impact" else 0)
	if not _founder_cue.is_empty():
		var elapsed: float = _now-float(_founder_cue.at)
		if _outcome.is_empty() and _player_key.begins_with("michele") and elapsed>=0 and elapsed<float(_founder_cue.duration):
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
	if not _attack.is_empty() and _attack.get("passive") != "rinforzi-canini" and not _is_defeated(_attack.side):
		var t := (_now-float(_attack.at))/maxf(1,float(_attack.duration))
		if t>=0 and t<1:
			var side: String = _attack.side
			var target: String = "enemy" if side=="player" else "player"
			var approach := clampf((t-0.08)/0.32,0,1)
			var recovery := clampf((t-0.70)/0.28,0,1)
			if _attack.get("passive") == "michele-il-terzo":
				_show_kamehameha(t)
			elif not (ranged and side == "player"):
				var actor: Node2D = fighters[side].active_actor()
				var returning := t >= 0.70
				var phase := recovery if returning else approach
				var travel := smoothstep(0.0,1.0,phase)
				var pose_progress := travel
				if actor._locomotion.get("mode") == "mechanical":
					# Two eased footfalls with a stop between them. The atlas still plays through the stop.
					travel = 0.5*(smoothstep(0.12,0.42,phase)+smoothstep(0.55,0.90,phase))
					pose_progress = phase
				var amount := 1.0-travel if returning else travel
				var reach: float = fighters[side].strike_reach()*fighters[side].scale.x
				var padding: float = actor._animations.get("attack",{}).get("target_padding",0.0)*fighters[target].scale.x
				var offset := (reach+padding)*(-1.0 if target=="enemy" else 1.0)
				var end: Vector2 = _homes[target]+fighters[target].contact_offset()+Vector2(offset,0)-fighters[side].contact_offset()
				fighters[side].position = _homes[side].lerp(end,amount)
				fighters[side].apply_travel(_homes[side],amount)
				if (t>0.08 and t<0.4) or (t>0.70 and t<0.98):
					var total: float = _homes[side].distance_to(end)/fighters[side].scale.x
					fighters[side].sample_locomotion((1.0+pose_progress if returning else pose_progress)*total,total,returning)
					if actor._locomotion.get("mode","burst") == "burst" and actor._animations.has("advance"):
						var direction := signf(end.x-_homes[side].x)*(-1.0 if t>0.70 else 1.0)
						_motion_fx.present(actor,direction,recovery if t>0.70 else approach,snapshot.get("reducedEffects",false))
				if side == "player" and _player_key == "ugo" and t >= 0.55 and t < 0.70:
					_duo_fx.present({"kind":"impact","origin":_duo_fx.to_local(fighters.player.strike_origin()),"member":fighters.player._active_member,"strength":1.0-(t-0.55)/0.15,"size":clampf(fighters.player.scale.x,0.6,1.4),"reduced":snapshot.get("reducedEffects",false)})
			elif t >= 0.28:
				var progress := clampf((t-0.28)/0.72,0,0.999)
				var count: int = _effect_textures.ki_blast.size()
				var frame_progress := lerpf(2.0/count,6.0/count,clampf(progress/0.73,0,1)) if progress<=0.73 else lerpf(6.0/count,0.999,clampf((progress-0.73)/0.27,0,1))
				_blast.texture = _effect_textures.ki_blast[mini(int(frame_progress*count),count-1)]
				_blast.scale = fighters.player.scale
				var start: Vector2 = _homes.player + Vector2(152,-290)*fighters.player.scale
				var end: Vector2 = _homes.enemy + Vector2(0,-85)*fighters.enemy.scale
				_blast.position = start.lerp(end,smoothstep(0.05,0.73,progress))
				_blast.show()
	_present_antonio_canine()
	if ranged and _outcome.is_empty():
		_show_aura(int(_now/120.0)%_effect_textures.transformation_aura.size(),0.32)
	if _player_key == "ugo" and snapshot.phase == "jackpot" and _outcome.is_empty() and _duo_fx.frame.is_empty():
		_duo_fx.present({"kind":"jackpot","extent":_arena.size,"elapsed":_now/1000.0,"reduced":snapshot.get("reducedEffects",false)})
	for cue in snapshot.cues:
		var elapsed: float = _now-float(cue.at)
		if elapsed<0 or elapsed>=float(cue.duration): continue
		match str(cue.kind):
			"canine-entry":
				if _outcome.is_empty(): _title.text = "RINFORZI CANINI"
			"transformation":
				if snapshot.get("playerForm","base") == "charging" and _outcome.is_empty():
					var count: int = _effect_textures.transformation_aura.size()
					_show_aura(mini(int(elapsed/maxf(1,float(cue.duration))*count),count-1),1.0)
					_title.text = "RISVEGLIO" if elapsed >= float(cue.duration)*0.72 else ""
			"domain":
				_title.text = "DOMAIN\nEXPANSION" if elapsed>=1250 else "DOMAIN" if elapsed>=600 else ""
				if _player_key == "ugo" and _outcome.is_empty():
					var origins := [fighters.player.sprite.global_position+Vector2(0,-80)*fighters.player.scale,fighters.player.companion.sprite.global_position+Vector2(0,-80)*fighters.player.scale]
					_duo_fx.present({"kind":"domain","origins":origins,"progress":elapsed/float(cue.duration),"strength":sin(elapsed/float(cue.duration)*PI),"size":clampf(fighters.player.scale.x,0.6,1.4),"reduced":snapshot.get("reducedEffects",false)})
			"dice": _badge.text = "DADO %d" % cue.get("face",0)
			"coin": _badge.text = ("TESTA" if cue.heads else "CROCE") if cue.has("heads") else "ULTIMA PUNTATA · ?"
			"slot":
				var digits: Array[String] = []
				for n in cue.get("reels",[-1,-1,-1]): digits.append(str(n) if n>=0 else str(int(_now/47)%10))
				_badge.text = "  ".join(digits)
			"jackpot": _badge.text = "JACKPOT"
	_sample_passive_fx()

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
		if not visual.is_empty():
			fx_events.append({
				"id": cue.id,
				"at": cue.at,
				"duration": minf(900.0, float(cue.duration)),
				"visual": visual,
				"passive_id": passive_id,
			})
	_passive_fx.sample_events(fx_events, _now, snapshot.get("reducedEffects", false))

func _present_antonio_canine() -> void:
	if _canine == null: return
	if _player_key != "antonio" or _is_defeated("player"):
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
	if _window != null: _window.removeEventListener("message",_listener)
