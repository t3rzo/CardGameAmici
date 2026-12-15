extends Node2D

signal action_finished
var playback_speed := 1.0
var suspended := false
var facing := 1.0
var _animations: Dictionary = {}
var _textures: Dictionary = {}
var _base_height := 208.0
var _kind := "idle"
var _elapsed := 0.0
var _finished := false
var _host_sampled := false
var companion: Node2D
var _active_member := 0
var _next_member := 0
var _shadow_drop := 0.0
var _layout_bounds := Vector2(-64,64)
var _locomotion: Dictionary = {}
var _idle_cycle: Array = []
var _base_sprite_scale := 1.0
@onready var sprite: Sprite2D = $Sprite

func configure(info: Dictionary) -> void:
	_textures.clear()
	_base_height = float(info.base_height)
	_animations = info.animations
	_locomotion = info.get("locomotion",{}).duplicate(true)
	_idle_cycle = info.get("idle_cycle",[]).duplicate()
	var bounds: Array = info.get("layout_bounds",[-64.0,64.0])
	_layout_bounds = Vector2(bounds[0],bounds[1])
	_base_sprite_scale = float(info.get("texture_scale",1.0))
	sprite.scale = Vector2.ONE * _base_sprite_scale
	sprite.skew = 0.0
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if info.get("smooth",false) else CanvasItem.TEXTURE_FILTER_NEAREST
	sprite.material = null
	if info.get("powered_material",false):
		var powered := ShaderMaterial.new()
		powered.shader = preload("res://battle/original_powered.gdshader")
		sprite.material = powered
	var texture: Texture2D = load(info.texture)
	for kind in _animations:
		var action_texture: Texture2D = load(_animations[kind].texture) if _animations[kind].has("texture") else texture
		var textures: Array = []
		for frame in _animations[kind].frames:
			var atlas := AtlasTexture.new()
			atlas.atlas = action_texture
			atlas.region = Rect2(frame.region[0], frame.region[1], frame.region[2], frame.region[3])
			textures.append(atlas)
		_textures[kind] = textures
	play_action("idle", {})
	queue_redraw()

func clear_partner() -> void:
	if companion != null:
		remove_child(companion)
		companion.queue_free()
		companion = null
	sprite.position = Vector2.ZERO
	_active_member = 0
	_next_member = 0

func add_partner(info: Dictionary, partner_name: String = "Cesarini") -> void:
	companion = load("res://battle/fighter.tscn").instantiate()
	companion.name = partner_name
	add_child(companion)
	companion.configure(info)
	companion.position.x = -36
	sprite.position.x = 36
	# Independent breathing phase, separate drawings and separate animation state.
	companion.play_action_at("idle", 750)
	queue_redraw()

func begin_attack() -> void:
	if companion == null: return
	_active_member = _next_member
	_next_member = 1-_next_member
	play_action("idle", {})

# Keep the supporting character at home while the other actor advances.
func apply_travel(home: Vector2, amount: float) -> void:
	_shadow_drop = maxf(0,home.y-position.y)/absf(scale.y)
	queue_redraw()
	if companion == null: return
	companion._shadow_drop = _shadow_drop if _active_member == 1 else 0.0
	companion.queue_redraw()
	var local_travel := (position-home)/scale
	sprite.position = Vector2(36,0) - (local_travel if _active_member == 1 else Vector2.ZERO)
	companion.position = Vector2(-36+72*amount if _active_member == 1 else -36,0) - (local_travel if _active_member == 0 else Vector2.ZERO)
	queue_redraw()

func contact_offset() -> Vector2:
	return Vector2(36*scale.x,0) if companion != null else Vector2.ZERO

func horizontal_bounds() -> Vector2:
	var bounds := _layout_bounds
	if companion != null:
		var partner_bounds: Vector2 = companion.horizontal_bounds()
		bounds = Vector2(minf(_layout_bounds.x+36,partner_bounds.x-36),maxf(_layout_bounds.y+36,partner_bounds.y-36))
	return Vector2(-bounds.y,-bounds.x) if facing < 0.0 else bounds

func active_actor() -> Node2D:
	return companion if companion != null and _active_member == 1 else self

func strike_reach() -> float:
	return float(active_actor()._animations.get("attack",{}).get("reach",70.0))

func strike_origin() -> Vector2:
	var actor := active_actor()
	var point: Array = actor._animations.get("attack",{}).get("hand",[70.0,-86.0])
	return actor.sprite.global_position+Vector2(point[0],point[1])*scale

func uses_dash_glide() -> bool:
	var mode: String = _locomotion.get("mode", "burst")
	return mode == "dash" or (mode == "burst" and not _animations.has("advance"))

func set_dash_pose(skew_rad: float = 0.0, stretch: Vector2 = Vector2.ONE) -> void:
	sprite.skew = skew_rad
	sprite.scale = Vector2(_base_sprite_scale * stretch.x, _base_sprite_scale * stretch.y)
	if companion != null:
		companion.set_dash_pose(0.0, Vector2.ONE)

func sample_idle_guard() -> void:
	if _animations.has("idle"):
		_host_sampled = true
		_kind = "idle"
		_finished = false
		_render(0)

func sample_dash_frame(returning: bool) -> void:
	if not returning and _animations.has("attack"):
		var anim: Dictionary = _animations.attack
		var fallback: int = mini(6, maxi(1, int(anim.get("contact_frame", 10)) - 4))
		var idx: int = clampi(int(anim.get("dash_frame", fallback)), 0, anim.frames.size() - 1)
		_host_sampled = true
		_kind = "attack"
		_finished = false
		_render(idx)
		return
	sample_idle_guard()

# Distance drives footfalls, so slowing the approach cannot make the feet skate.
func sample_locomotion(distance: float, total_distance: float, returning: bool) -> void:
	if companion != null and _active_member == 1:
		var ratio := distance/maxf(1,total_distance)
		companion.sample_locomotion(distance+72*ratio,total_distance+72,returning)
		return
	if _locomotion.get("mode","burst") != "cycle":
		if not _animations.has("advance"): return
		var progress := clampf(distance/maxf(1,total_distance)-(1.0 if returning else 0.0),0,1)
		var action := "retreat" if returning and _animations.has("retreat") else "advance"
		# A single grounded step follows travel and keeps the guard toward the enemy.
		if returning and action == "advance": progress = 1.0-progress
		_host_sampled = true
		_kind = action
		_finished = false
		var frames: Array = _animations[action].frames
		_render(mini(int(progress*frames.size()),frames.size()-1))
		return
	if not _animations.has("run"): return
	var animation: Dictionary = _animations.run
	var stride: float = animation.get("stride",72.0)
	var phase := fposmod(distance/maxf(1,stride),1.0)
	_host_sampled = true
	_kind = "run"
	_finished = false
	_render(mini(int(phase*animation.frames.size()),animation.frames.size()-1))
	sprite.flip_h = returning

func _draw() -> void:
	var points := PackedVector2Array()
	for index in 24:
		var angle := TAU * index / 24.0
		points.append(Vector2(cos(angle) * minf(62,_base_height*0.24) + sprite.position.x, sin(angle) * 7 + _shadow_drop))
	draw_colored_polygon(points, Color(0.02, 0.025, 0.02, 0.38))

func set_facing(dir: float) -> void:
	facing = -1.0 if dir < 0.0 else 1.0
	scale.x = absf(scale.x) * facing

func set_display_height(height: float) -> void:
	var s := height / _base_height
	scale = Vector2(s * facing, s)

func play_action(kind: String, _payload: Dictionary) -> void:
	if companion != null: companion.play_action(kind, _payload)
	if not _animations.has(kind): kind = "idle"
	_host_sampled = false
	_kind = kind
	_elapsed = 0
	_finished = false
	_render(0)

func play_action_at(kind: String, elapsed_ms: float) -> void:
	play_action(kind,{})
	_elapsed = maxf(0,elapsed_ms)/1000.0
	if _sample_idle_cycle():
		if companion != null: companion.play_action_at(kind,elapsed_ms)
		return
	var animation: Dictionary = _animations[_kind]
	var index := int(floorf(_elapsed*float(animation.fps)))
	if animation.loop: index %= animation.frames.size()
	else: index = mini(index,animation.frames.size()-1)
	_render(index)
	if companion != null: companion.play_action_at(kind, elapsed_ms)

# Pose and travel are sampled by the same presentation clock. No second timer.
func sample_action(kind: String, elapsed_ms: float, duration_ms: float, first_frame: int = 0) -> void:
	if companion != null:
		if kind != "attack" or _active_member == 1:
			var lag := 0.04 if kind == "domain" else 0.0
			var partner_elapsed := maxf(0,elapsed_ms-duration_ms*lag)/(1.0-lag)
			companion.sample_action(kind,partner_elapsed,duration_ms,first_frame)
		if kind == "attack" and _active_member == 1: return
	if not _animations.has(kind): return
	if elapsed_ms >= duration_ms or duration_ms <= 0:
		if _host_sampled and _kind == kind: play_action("idle", {})
		return
	_host_sampled = true
	_kind = kind
	_finished = false
	var animation: Dictionary = _animations[kind]
	var progress := clampf(elapsed_ms / duration_ms, 0, 1)
	if kind == "attack" and animation.has("contact_frame"):
		var contact: float = (float(animation.contact_frame)+0.1)/animation.frames.size()
		progress = lerpf(0,contact,progress*2) if progress <= 0.5 else lerpf(contact,0.999,(progress-0.5)*2)
	var start := clampi(first_frame,0,animation.frames.size()-1)
	_render(mini(start+int(floorf(progress * (animation.frames.size()-start))), animation.frames.size()-1))

func finish_sampled_action() -> void:
	if companion != null: companion.finish_sampled_action()
	if _host_sampled: play_action("idle", {})

func _sample_idle_cycle() -> bool:
	if _kind != "idle" or _idle_cycle.is_empty(): return false
	var duration := 0.0
	for action in _idle_cycle:
		if not _animations.has(action): return false
		duration += _animations[action].frames.size()/float(_animations[action].fps)
	var phase := fposmod(_elapsed,maxf(0.001,duration))
	for action in _idle_cycle:
		var info: Dictionary = _animations[action]
		var length: float = info.frames.size()/float(info.fps)
		if phase < length:
			_render(mini(int(phase*info.fps),info.frames.size()-1),action)
			return true
		phase -= length
	return false

func _render(index: int, action_override: String = "") -> void:
	var action := _kind if action_override.is_empty() else action_override
	if not _textures.has(action): return
	sprite.flip_h = false
	sprite.texture = _textures[action][index]
	var offset_data: Array = _animations[action].frames[index].offset
	sprite.offset = Vector2(offset_data[0], offset_data[1])

func _process(delta: float) -> void:
	if companion != null:
		companion.suspended = suspended
		companion.playback_speed = playback_speed
	if suspended or _host_sampled or _animations.is_empty() or _finished: return
	_elapsed += minf(delta, 0.1) * playback_speed
	if _sample_idle_cycle(): return
	var animation: Dictionary = _animations[_kind]
	var index := int(floorf(_elapsed * float(animation.fps)))
	if animation.loop:
		index %= animation.frames.size()
	elif index >= animation.frames.size():
		index = animation.frames.size() - 1
		_finished = true
	_render(index)
	if _finished:
		action_finished.emit()
		if _kind != "defeat": play_action("idle", {})
