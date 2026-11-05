extends Control
## Read-only host presentation. No combat resolver, RNG, rewards, storage or audio.
signal summary_changed(text: String)
const Arena = preload("res://battle/arena.tscn")
var safe_insets := Vector4.ZERO
var session := ""
var snapshot: Dictionary = {}
var fighters: Dictionary = {}
var video: VideoStreamPlayer
var _arena: Control
var _meta: Dictionary
var _badge: Label
var _title: Label
var _card: TextureRect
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

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	_arena = Arena.instantiate()
	add_child(_arena)
	fighters = {"player":_arena.get_node("Player"),"enemy":_arena.get_node("Enemy")}
	fighters.player.configure(_meta.fighters.ugo)
	fighters.enemy.configure(_meta.fighters.matteo)
	video = VideoStreamPlayer.new()
	video.stream = load("res://assets/battle/domain-hands.ogv")
	video.expand = true
	video.hide()
	_arena.add_child(video)
	_card = TextureRect.new()
	_card.texture = load("res://assets/battle/ugo-card.jpg")
	_card.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_card.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_card.hide()
	_arena.add_child(_card)
	_title = _label(40)
	_badge = _label(26)
	layout_for_size(get_viewport_rect().size)
	_arena.hide()
	if OS.has_feature("web"):
		session = str(JavaScriptBridge.eval("decodeURIComponent(location.hash.slice(1))"))
		_window = JavaScriptBridge.get_interface("window")
		_callback = JavaScriptBridge.create_callback(_message)
		JavaScriptBridge.eval("window.__installLiveBattle=function(callback){const listener=e=>{if(e.source===parent&&e.origin===location.origin)callback(e)};addEventListener('message',listener);return listener}")
		_listener = _window.__installLiveBattle(_callback)
		JavaScriptBridge.eval("parent.postMessage({protocol:1,type:'ready',session:"+JSON.stringify(session)+"},location.origin)")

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
	if s.player.get("name") != "Ugo e Cesarini" or s.enemy.get("name") != "Matteo Iazzetta": return false
	for side in ["player","enemy"]:
		for key in ["hp","maxHp","attack","defense","speed"]:
			var number = s[side].get(key)
			if not (number is int or number is float) or not is_finite(float(number)) or number < 0: return false
	if not s.get("cues") is Array or s.cues.size()>24 or not s.get("phase") in ["normal","domain","jackpot","rest"]: return false
	if not s.get("outcome") in ["","victory","defeat","fled"] or not s.get("paused") is bool: return false
	var now = s.get("nowMs")
	if not (now is int or now is float) or not is_finite(float(now)) or now < 0: return false
	for cue in s.cues:
		if not cue is Dictionary: return false
		for key in ["id","at","duration"]:
			var number = cue.get(key)
			if not (number is int or number is float) or not is_finite(float(number)) or number < 0: return false
		if not cue.get("kind") in ["attack","skill","impact","dice","hit","crit","regen","domain","slot","jackpot","coin","death","pulse"]: return false
		if cue.kind in ["attack","skill","impact"] and not cue.get("side") in ["player","enemy"]: return false
		if cue.has("heads") and not cue.heads is bool: return false
		if cue.kind == "slot":
			if not cue.get("reels") is Array or cue.reels.size()!=3: return false
			for digit in cue.reels:
				if not (digit is int or digit is float) or not is_finite(float(digit)) or digit!=floorf(float(digit)) or digit < -1 or digit>9: return false
		if cue.kind == "dice":
			var face = cue.get("face")
			if not (face is int or face is float) or face!=floorf(float(face)) or face<1 or face>6: return false
	var initial_packet := snapshot.is_empty()
	_revision = int(revision)
	snapshot = s.duplicate(true)
	_now = float(now)
	_host_paused = s.paused
	set_hidden(_hidden)
	_arena.show()
	var atlas := AtlasTexture.new()
	atlas.atlas = load(_meta.arena.texture)
	var region: Array = _meta.arena.domain if s.phase in ["domain","jackpot"] and s.outcome.is_empty() else _meta.arena.normal
	atlas.region = Rect2(region[0],region[1],region[2],region[3])
	_arena.get_node("Backdrop").texture = atlas
	for cue in s.cues:
		if _seen.has(cue.id): continue
		_seen[cue.id] = true
		if _seen.size()>128: _seen.erase(_seen.keys()[0])
		if _now-cue.at >=cue.duration: continue
		var side: String = cue.get("side","player")
		if not fighters.has(side): continue
		if cue.kind in ["attack","skill"]:
			_pose_cues[side] = cue.duplicate()
			if cue.kind == "attack": _attack = cue.duplicate()
		elif cue.kind == "impact": _pose_cues[side] = cue.duplicate()
		elif cue.kind == "death":
			_pose_cues.erase("player")
			fighters.player.play_action("defeat",{})
		elif cue.kind == "domain" and not initial_packet and _now-cue.at < 100:
			video.play()
	if s.outcome != _outcome:
		_outcome = s.outcome
		if _outcome in ["victory","defeat"]:
			var defeated := "enemy" if _outcome=="victory" else "player"
			_pose_cues.erase(defeated)
			fighters[defeated].play_action("defeat",{})
	_draw_cues()
	summary_changed.emit("%s %d/%d HP; %s %d/%d HP; %s; %s" % [s.player.name,s.player.hp,s.player.maxHp,s.enemy.name,s.enemy.hp,s.enemy.maxHp,s.phase,s.outcome])
	return true

func layout_for_size(view: Vector2) -> void:
	if _arena == null: return
	_arena.position = Vector2.ZERO
	_arena.size = view
	var ground: float = _arena.layout_stage(view)
	for side in fighters:
		_homes[side] = Vector2(view.x*(0.25 if side=="player" else 0.75),ground)
		fighters[side].position = _homes[side]
		fighters[side].set_display_height(minf(230,view.y*0.55))
	video.position = view*Vector2(0.25,0.05)
	video.size = view*Vector2(0.68,0.8)
	_card.position = view*Vector2(0.05,0.08)
	_card.size = view*Vector2(0.25,0.66)
	_title.position = Vector2(0,view.y*0.2)
	_title.size = Vector2(view.x,view.y*0.5)
	_title.add_theme_font_size_override("font_size",int(clampf(view.y*0.12,22,52)))
	_badge.position = Vector2(0,view.y*0.12)
	_badge.size = Vector2(view.x,70)

func set_host_hidden(value: bool) -> void:
	_host_paused = value
	set_hidden(_hidden)

func set_hidden(value: bool) -> void:
	_hidden = value
	for fighter in fighters.values(): fighter.suspended = _hidden or _host_paused
	if video != null: video.paused = _hidden or _host_paused

func _process(delta: float) -> void:
	if snapshot.is_empty() or _hidden or _host_paused: return
	_now += minf(delta,0.1)*1000
	_draw_cues()

func _draw_cues() -> void:
	_badge.text = ""
	_title.text = ""
	_card.hide()
	video.hide()
	for side in _pose_cues.keys():
		var pose: Dictionary = _pose_cues[side]
		var elapsed := _now-float(pose.at)
		fighters[side].sample_action("hit" if pose.kind == "impact" else pose.kind,elapsed,float(pose.duration))
		if elapsed >= float(pose.duration): _pose_cues.erase(side)
	for side in _homes: fighters[side].position = _homes[side]
	if not _attack.is_empty():
		var t := (_now-float(_attack.at))/maxf(1,float(_attack.duration))
		if t>=0 and t<1:
			var side: String = _attack.side
			var target: String = "enemy" if side=="player" else "player"
			var amount := smoothstep(0.15,0.45,t) if t < 0.6 else 1.0-smoothstep(0.6,1.0,t)
			fighters[side].position = _homes[side].lerp(_homes[target]+Vector2(-65 if target=="enemy" else 65,0),amount)
	for cue in snapshot.cues:
		var elapsed: float = _now-float(cue.at)
		if elapsed<0 or elapsed>=float(cue.duration): continue
		match str(cue.kind):
			"domain":
				_card.show()
				video.visible = video.is_playing()
				_title.text = "DOMAIN\nEXPANSION" if elapsed>=1250 else "DOMAIN" if elapsed>=600 else ""
			"dice": _badge.text = "DADO %d" % cue.get("face",0)
			"coin": _badge.text = ("TESTA" if cue.heads else "CROCE") if cue.has("heads") else "ULTIMA PUNTATA · ?"
			"slot":
				var digits: Array[String] = []
				for n in cue.get("reels",[-1,-1,-1]): digits.append(str(n) if n>=0 else str(int(_now/47)%10))
				_badge.text = "  ".join(digits)
			"jackpot": _badge.text = "JACKPOT"

func _exit_tree() -> void:
	if _window != null: _window.removeEventListener("message",_listener)
	if video != null: video.stop()
