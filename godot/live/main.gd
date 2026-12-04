extends Control
## Read-only host presentation. No combat resolver, RNG, rewards, storage or audio.
signal summary_changed(text: String)
const Arena = preload("res://battle/arena.tscn")
const PassiveFx = preload("res://battle/passive_fx.gd")
const FIGHTER_PACKS := {
	"michele_base": {"id": "michele", "probe": "res://assets/battle/michele-original/base-idle.png"},
	"michele_ss3": {"id": "michele", "probe": "res://assets/battle/michele-original/base-idle.png"},
	"ugo": {"id": "ugo", "probe": "res://assets/battle/ugo-cesarini-original/ugo-idle.png"},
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
var _loaded_packs: Dictionary = {}
var _loading_pack := ""
var _pending_packet: Dictionary = {}
var _pack_http: HTTPRequest
var _aura: Sprite2D
var _blast: Sprite2D
var _beam: Sprite2D
var _beam_tail: Sprite2D
var _effect_textures: Dictionary = {}
var _founder_cue: Dictionary = {}
var _duo_presentation: Node2D
var _duo_pose_active := false
var _passive_fx: Node2D

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	_arena = Arena.instantiate()
	add_child(_arena)
	fighters = {"player":_arena.get_node("Player"),"enemy":_arena.get_node("Enemy")}
	fighters.enemy.configure(_meta.fighters.matteo)
	_aura = _effect_sprite(0)
	_arena.move_child(_aura,_arena.get_node("Player").get_index())
	_blast = _effect_sprite(2)
	if _meta.has("michele_original"):
		var origin: Array = _meta.effects.ki_blast.origin
		_blast.offset = -Vector2(origin[0],origin[1])
	_beam = _effect_sprite(2)
	_beam_tail = _effect_sprite(2)
	_title = _label(40)
	_badge = _label(26)
	_passive_fx = PassiveFx.new()
	_passive_fx.z_index = 4
	_arena.add_child(_passive_fx)
	layout_for_size(get_viewport_rect().size)
	_arena.hide()
	if OS.has_feature("web"):
		session = str(JavaScriptBridge.eval("decodeURIComponent(location.hash.slice(1))"))
		_window = JavaScriptBridge.get_interface("window")
		_callback = JavaScriptBridge.create_callback(_message)
		JavaScriptBridge.eval("window.__installLiveBattle=function(callback){const listener=e=>{if(e.source===parent&&e.origin===location.origin)callback(e)};addEventListener('message',listener);return listener}")
		_listener = _window.__installLiveBattle(_callback)
		JavaScriptBridge.eval("parent.postMessage({protocol:1,type:'ready',session:"+JSON.stringify(session)+"},location.origin)")

func _setup_duo_presentation() -> void:
	if not _meta.has("ugo_duo_original") or _duo_presentation != null: return
	_duo_presentation = load("res://battle/duo_presentation.gd").new()
	_arena.add_child(_duo_presentation)
	_arena.move_child(_duo_presentation,_arena.get_node("Player").get_index())
	_duo_presentation.configure(_meta.ugo_duo_original)

func _ensure_michele_effects() -> void:
	for effect_name in ["transformation_aura","ki_blast","kamehameha"]:
		if _effect_textures.has(effect_name): continue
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

func _pack_ready(player_key: String) -> bool:
	if not FIGHTER_PACKS.has(player_key): return true
	var spec: Dictionary = FIGHTER_PACKS[player_key]
	var pack_id: String = spec.id
	if _loaded_packs.get(pack_id, false): return true
	if ResourceLoader.exists(spec.probe):
		_loaded_packs[pack_id] = true
		return true
	return false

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
	if not _pending_packet.is_empty():
		var pending := _pending_packet
		_pending_packet = {}
		accept_packet(pending)

func _notify_pack_error() -> void:
	_pending_packet = {}
	_badge.text = ""
	if OS.has_feature("web"):
		JavaScriptBridge.eval("parent.postMessage({protocol:1,type:'error',session:"+JSON.stringify(session)+"},location.origin)")

func _effect_sprite(layer: int) -> Sprite2D:
	var effect := Sprite2D.new()
	effect.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if _meta.has("michele_original") else CanvasItem.TEXTURE_FILTER_NEAREST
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
	if not s.player.get("name") in ["Ugo e Cesarini","Michele Castaldo"] or not s.enemy.get("name") in ["Matteo Iazzetta","Mario Postongino"]: return false
	var form = s.get("playerForm","base")
	if not form in ["base","charging","ssj3"]: return false
	var is_michele: bool = s.player.name == "Michele Castaldo"
	if not is_michele and form != "base": return false
	for side in ["player","enemy"]:
		for key in ["hp","maxHp","attack","defense","speed"]:
			var number = s[side].get(key)
			if not (number is int or number is float) or not is_finite(float(number)) or number < 0: return false
	if not s.get("cues") is Array or s.cues.size()>24 or not s.get("phase") in ["normal","domain","jackpot","rest"]: return false
	if not s.get("outcome") in ["","victory","defeat","fled"] or not s.get("paused") is bool: return false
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
		if not cue.get("kind") in ["attack","skill","impact","transformation","founder","dice","hit","crit","regen","domain","slot","jackpot","coin","death","pulse"]: return false
		if cue.kind in ["attack","skill","impact","transformation","founder"] and not cue.get("side") in ["player","enemy"]: return false
		if cue.kind in ["transformation","founder"] and (not is_michele or cue.side != "player"): return false
		if cue.has("passive"):
			if not cue.passive is String: return false
			if cue.passive != "michele-il-terzo" or not is_michele or cue.kind != "attack" or cue.side != "player": return false
		if cue.has("heads") and not cue.heads is bool: return false
		for key in ["heal","atkGain","luckGain"]:
			if cue.has(key):
				var benefit = cue[key]
				if not (benefit is int or benefit is float) or not is_finite(float(benefit)) or benefit<0: return false
		for key in ["opened","failedOpening","blocked"]:
			if cue.has(key) and not cue[key] is bool: return false
		if cue.has("result") and not cue.result in ["miss","pair","jackpot"]: return false
		if cue.kind == "slot":
			if not cue.get("reels") is Array or cue.reels.size()!=3: return false
			for digit in cue.reels:
				if not (digit is int or digit is float) or not is_finite(float(digit)) or digit!=floorf(float(digit)) or digit < -1 or digit>9: return false
		if cue.kind == "dice":
			var face = cue.get("face")
			if not (face is int or face is float) or face!=floorf(float(face)) or face<1 or face>6: return false
	var player_key: String = ("michele_ss3" if form == "ssj3" else "michele_base") if is_michele else "ugo"
	if not _pack_ready(player_key):
		_request_fighter_pack(FIGHTER_PACKS[player_key].id, packet)
		return true
	_revision = int(revision)
	snapshot = s.duplicate(true)
	_now = float(now)
	_host_paused = s.paused
	if player_key != _player_key:
		if _duo_presentation != null: _duo_presentation.reset()
		_duo_pose_active = false
		fighters.player.clear_partner()
		if player_key.begins_with("michele"): _ensure_michele_effects()
		fighters.player.configure(_meta.fighters[player_key])
		if player_key == "ugo":
			fighters.player.add_partner(_meta.fighters.cesarini)
			_setup_duo_presentation()
		fighters.player.show()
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
		if cue.kind in ["attack","skill","transformation"]:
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

func _show_kamehameha(progress: float) -> void:
	if not _effect_textures.has("kamehameha") or _effect_textures.kamehameha.is_empty(): return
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
	for side in fighters:
		_homes[side] = Vector2(view.x*(0.25 if side=="player" else 0.75),ground)
		fighters[side].position = _homes[side]
		var height: float = minf(230,view.y*0.55)
		if _player_key=="ugo" and _meta.has("ugo_duo_original"): height = minf(height,view.x*0.30)
		fighters[side].set_display_height(height)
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

func _process(delta: float) -> void:
	if snapshot.is_empty() or _hidden or _host_paused: return
	_now += minf(delta,0.1)*1000
	_draw_cues()

func _draw_cues() -> void:
	_start_cues()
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
		if pose.kind == "attack" and not pose.has("passive") and not (side=="player" and _player_key=="michele_ss3"):
			# Run into a planted wind-up, strike, contact hold, then recover.
			var t := elapsed/maxf(1,float(pose.duration))
			var contact: float = fighters[side].attack_contact_progress()
			var progress := contact*clampf((t-0.4)/0.15,0,1) if t<0.55 else contact if t<0.585 else contact+(0.999-contact)*clampf((t-0.585)/0.115,0,1)
			elapsed = progress*float(pose.duration)
		elif pose.kind == "attack" and not pose.has("passive") and side=="player" and _player_key=="michele_ss3" and _meta.has("michele_original"):
			# Keep the generated palm release extended until the ranged hit resolves.
			var t := elapsed/maxf(1,float(pose.duration))
			var progress := lerpf(0,7.0/24.0,clampf(t/0.28,0,1)) if t<0.28 else lerpf(7.0/24.0,14.0/24.0,clampf((t-0.28)/0.54,0,1)) if t<0.82 else lerpf(14.0/24.0,0.999,clampf((t-0.82)/0.18,0,1))
			elapsed = progress*float(pose.duration)
		# Hit frame0 is the unchanged guard; show the first visible flinch at contact.
		var key: String = _player_key if side=="player" else _enemy_key
		var hit_start: int = _meta.fighters[key].get("hit_start_frame",1)
		fighters[side].sample_action(action,elapsed,float(pose.duration),hit_start if pose.kind=="impact" else 0)
	if not _founder_cue.is_empty() and _outcome.is_empty():
		var founder_elapsed: float = _now-float(_founder_cue.at)
		if founder_elapsed >= 0 and founder_elapsed < float(_founder_cue.duration):
			fighters.player.sample_action("founder",founder_elapsed,float(_founder_cue.duration))
			_badge.text = "FONDATORE · 1 HP"
		elif founder_elapsed >= float(_founder_cue.duration):
			_founder_cue = {}
			if not _pose_cues.has("player"): fighters.player.finish_sampled_action()
	for side in _homes:
		if _is_defeated(side): continue
		fighters[side].position = _homes[side]
		fighters[side].apply_travel(_homes[side],0)
	var ranged: bool = _player_key == "michele_ss3"
	if not _attack.is_empty() and not _is_defeated(_attack.side):
		var t := (_now-float(_attack.at))/maxf(1,float(_attack.duration))
		if t>=0 and t<1:
			var side: String = _attack.side
			var target: String = "enemy" if side=="player" else "player"
			var approach := clampf((t-0.08)/0.32,0,1)
			var recovery := clampf((t-0.70)/0.28,0,1)
			var amount := smoothstep(0,1,approach) if t<0.70 else 1.0-smoothstep(0,1,recovery)
			if _attack.get("passive") == "michele-il-terzo":
				_show_kamehameha(t)
			elif not (ranged and side == "player"):
				var reach: float = fighters[side].attack_reach()
				fighters[side].position = _homes[side].lerp(_homes[target]+fighters[target].contact_offset()+Vector2(-reach if target=="enemy" else reach,0)-fighters[side].contact_offset(),amount)
				fighters[side].apply_travel(_homes[side],amount)
				if (t>0.08 and t<0.4) or (t>0.70 and t<0.98):
					var end: Vector2 = _homes[target]+fighters[target].contact_offset()+Vector2(-reach if target=="enemy" else reach,0)-fighters[side].contact_offset()
					var total: float = _homes[side].distance_to(end)/fighters[side].scale.x
					fighters[side].sample_locomotion((1.0-amount if t>0.70 else amount)*total,total,t>0.70)
			elif t >= 0.28 and _effect_textures.has("ki_blast") and not _effect_textures.ki_blast.is_empty():
				var progress := clampf((t-0.28)/0.72,0,0.999)
				var count: int = _effect_textures.ki_blast.size()
				var frame_progress := progress
				if _meta.has("michele_original"):
					# Keep the generated bright dart at contact; fade only after arrival.
					frame_progress = lerpf(2.0/count,6.0/count,clampf(progress/0.73,0,1)) if progress<=0.73 else lerpf(6.0/count,0.999,clampf((progress-0.73)/0.27,0,1))
				_blast.texture = _effect_textures.ki_blast[mini(int(frame_progress*count),count-1)]
				_blast.scale = fighters.player.scale
				var emitter := Vector2(152,-290) if _meta.has("michele_original") else Vector2(45,-96)
				var start: Vector2 = _homes.player + emitter*fighters.player.scale
				var end: Vector2 = _homes.enemy + Vector2(0,-85)*fighters.enemy.scale
				_blast.position = start.lerp(end,smoothstep(0.05,0.73,progress))
				_blast.show()
	if ranged and _outcome.is_empty() and _effect_textures.has("transformation_aura") and not _effect_textures.transformation_aura.is_empty():
		_show_aura(int(_now/120.0)%_effect_textures.transformation_aura.size() if _meta.has("michele_original") else 10+int(_now/120.0)%6,0.32)
	for cue in snapshot.cues:
		var elapsed: float = _now-float(cue.at)
		if elapsed<0 or elapsed>=float(cue.duration): continue
		match str(cue.kind):
			"transformation":
				if snapshot.get("playerForm","base") == "charging" and _outcome.is_empty() and _effect_textures.has("transformation_aura") and not _effect_textures.transformation_aura.is_empty():
					var count: int = _effect_textures.transformation_aura.size()
					_show_aura(mini(int(elapsed/maxf(1,float(cue.duration))*count),count-1),1.0)
					_title.text = "RISVEGLIO" if elapsed >= float(cue.duration)*0.72 else ""
			"domain":
				if _player_key=="ugo" and _meta.has("ugo_duo_original"):
					_title.text = "CIRCUITO\nDELLA FORTUNA" if elapsed>=1250 else "CIRCUITO" if elapsed>=600 else ""
				else: _title.text = "DOMAIN\nEXPANSION" if elapsed>=1250 else "DOMAIN" if elapsed>=600 else ""
			"dice": _badge.text = "DADO %d" % cue.get("face",0)
			"coin": _badge.text = ("TESTA" if cue.heads else "CROCE") if cue.has("heads") else "ULTIMA PUNTATA · ?"
			"slot":
				var digits: Array[String] = []
				for n in cue.get("reels",[-1,-1,-1]): digits.append(str(n) if n>=0 else str(int(_now/47)%10))
				_badge.text = "  ".join(digits)
			"jackpot": _badge.text = "JACKPOT"
	_sample_duo()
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
	_passive_fx.sample_events(fx_events, _now)

func _sample_duo() -> void:
	if _duo_presentation == null: return
	_duo_presentation.visible = _player_key=="ugo"
	if _player_key!="ugo": return
	var pose: Dictionary = _duo_presentation.sample(snapshot,_now,fighters.player)
	var busy: bool = _pose_cues.has("player") or _is_defeated("player")
	if not busy:
		if not pose.is_empty(): fighters.player.sample_action(pose.action,_now-float(pose.at),float(pose.duration))
		elif _duo_pose_active: fighters.player.finish_sampled_action()
	_duo_pose_active = not pose.is_empty() and not busy

func _show_aura(index: int, opacity: float) -> void:
	if not _effect_textures.has("transformation_aura") or _effect_textures.transformation_aura.is_empty(): return
	_aura.texture = _effect_textures.transformation_aura[index]
	if _meta.has("michele_original"): _aura.offset = -Vector2(256,256)
	_aura.scale = fighters.player.scale * 1.05
	var units: float = float(_meta.get("michele_original",{}).get("coordinate_scale",1.0)) if _player_key.begins_with("michele") else 1.0
	_aura.position = _homes.player + Vector2(0,-78)*units*fighters.player.scale
	_aura.modulate.a = opacity
	_aura.show()

func _is_defeated(side: String) -> bool:
	return (_outcome=="victory" and side=="enemy") or (_outcome=="defeat" and side=="player")

func _exit_tree() -> void:
	if _window != null: _window.removeEventListener("message",_listener)
