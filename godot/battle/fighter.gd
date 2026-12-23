extends Node2D

signal action_finished
var playback_speed := 1.0
var suspended := false
var facing := 1.0
const MAX_NON_IDLE_CACHED_ACTIONS := 2
const MOVE_SLOT_FALLBACKS := {
	"attack_1": ["attack_1", "attack"],
	"attack_2": ["attack_2", "attack"],
	"stance": ["stance", "idle"],
	"support": ["support", "idle"],
	"ultimate": ["ultimate", "attack_2", "attack"],
}
const STRIKE_SLOTS := ["attack", "attack_1", "attack_2", "ultimate"]
var _animations: Dictionary = {}
var _textures: Dictionary = {}
var _action_lru: Array[String] = []
var _default_texture_path := ""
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
var _idle_alts: Array = []
var _idle_loop_count := 0
var _next_fidget_at := 3
var _fidget_cycles_override := 0
var _rest_action := "idle"
var _current_frame := 0
var _base_sprite_scale := 1.0
var _base_material: Material
var _tactical_material: ShaderMaterial
@onready var sprite: Sprite2D = $Sprite

func configure(info: Dictionary) -> void:
	clear_textures()
	_base_height = float(info.base_height)
	_animations = info.animations
	_default_texture_path = str(info.get("texture", ""))
	_locomotion = info.get("locomotion",{}).duplicate(true)
	_idle_cycle = info.get("idle_cycle",[]).duplicate()
	_idle_alts = info.get("idle_alts",[]).duplicate()
	_rest_action = "idle"
	_idle_loop_count = 0
	_next_fidget_at = _roll_fidget_cycles()
	_current_frame = 0
	var bounds: Array = info.get("layout_bounds",[-64.0,64.0])
	_layout_bounds = Vector2(bounds[0],bounds[1])
	_base_sprite_scale = float(info.get("texture_scale",1.0))
	sprite.scale = Vector2.ONE * _base_sprite_scale
	sprite.skew = 0.0
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if info.get("smooth",false) else CanvasItem.TEXTURE_FILTER_NEAREST
	_base_material = null
	if info.get("powered_material",false):
		var powered := ShaderMaterial.new()
		powered.shader = preload("res://battle/original_powered.gdshader")
		_base_material = powered
	sprite.material = _base_material
	play_action("idle", {})
	queue_redraw()

func clear_textures() -> void:
	_textures.clear()
	_action_lru.clear()
	if sprite != null:
		sprite.texture = null
	if companion != null:
		companion.clear_textures()

func _ensure_action_textures(action: String) -> bool:
	if not _animations.has(action): return false
	if _textures.has(action):
		if action != "idle":
			_action_lru.erase(action)
			_action_lru.append(action)
		return true
	var anim: Dictionary = _animations[action]
	var tex_path: String = str(anim.get("texture", _default_texture_path))
	if tex_path.is_empty(): return false
	var action_texture: Texture2D = load(tex_path)
	if action_texture == null: return false
	var textures: Array = []
	for frame in anim.frames:
		var atlas := AtlasTexture.new()
		atlas.atlas = action_texture
		atlas.region = Rect2(frame.region[0], frame.region[1], frame.region[2], frame.region[3])
		textures.append(atlas)
	_textures[action] = textures
	if action != "idle":
		_action_lru.erase(action)
		_action_lru.append(action)
		_evict_unused_actions(action)
	return true

func _evict_unused_actions(keep_action: String) -> void:
	var limit := _action_lru.size()
	while _action_lru.size() > MAX_NON_IDLE_CACHED_ACTIONS and limit > 0:
		limit -= 1
		var candidate: String = _action_lru.pop_front()
		if candidate == keep_action or candidate == _kind or candidate == "idle" or candidate == _rest_action:
			_action_lru.append(candidate)
			continue
		_textures.erase(candidate)

func clear_partner() -> void:
	if companion != null:
		companion.clear_textures()
		remove_child(companion)
		companion.queue_free()
		companion = null
	sprite.position = Vector2.ZERO
	_active_member = 0
	_next_member = 0

func _partner_separation() -> float:
	return 36.0 * (_base_height / 128.0)

func add_partner(info: Dictionary, partner_name: String = "Cesarini") -> void:
	companion = load("res://battle/fighter.tscn").instantiate()
	companion.name = partner_name
	add_child(companion)
	companion.configure(info)
	var ratio := _base_height / maxf(1.0, companion._base_height)
	companion.scale = Vector2.ONE * ratio
	var sep := _partner_separation()
	companion.position.x = -sep
	sprite.position.x = sep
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
	var next_drop := maxf(0,home.y-position.y)/absf(scale.y)
	var dirty := absf(next_drop - _shadow_drop) > 0.05
	_shadow_drop = next_drop
	if companion == null:
		if dirty: queue_redraw()
		return
	var ratio := maxf(0.001, absf(companion.scale.y))
	var next_comp_drop := _shadow_drop / ratio if _active_member == 1 else 0.0
	if absf(next_comp_drop - companion._shadow_drop) > 0.05:
		companion._shadow_drop = next_comp_drop
		companion.queue_redraw()
	var sep := _partner_separation()
	var local_travel := (position-home)/scale
	var next_sprite_pos := Vector2(sep,0) - (local_travel if _active_member == 1 else Vector2.ZERO)
	var next_comp_pos := Vector2(-sep+(2.0*sep)*amount if _active_member == 1 else -sep,0) - (local_travel if _active_member == 0 else Vector2.ZERO)
	if sprite.position.distance_squared_to(next_sprite_pos) > 0.001:
		sprite.position = next_sprite_pos
		dirty = true
	if companion.position.distance_squared_to(next_comp_pos) > 0.001:
		companion.position = next_comp_pos
		dirty = true
	if dirty:
		queue_redraw()

func contact_offset() -> Vector2:
	return Vector2(_partner_separation()*scale.x,0) if companion != null else Vector2.ZERO

func horizontal_bounds() -> Vector2:
	var bounds := _layout_bounds
	if companion != null:
		var sep := _partner_separation()
		var partner_bounds: Vector2 = companion.horizontal_bounds() * absf(companion.scale.y)
		bounds = Vector2(minf(_layout_bounds.x+sep,partner_bounds.x-sep),maxf(_layout_bounds.y+sep,partner_bounds.y-sep))
	return Vector2(-bounds.y,-bounds.x) if facing < 0.0 else bounds

func active_actor() -> Node2D:
	return companion if companion != null and _active_member == 1 else self

func strike_reach() -> float:
	var actor := active_actor()
	var reach := float(actor._animations.get("attack",{}).get("reach",70.0))
	return reach * absf(actor.scale.x) if actor == companion else reach

func strike_origin() -> Vector2:
	var actor := active_actor()
	var point: Array = actor._animations.get("attack",{}).get("hand",[70.0,-86.0])
	var actor_scale := Vector2(scale.x * actor.scale.x, scale.y * actor.scale.y) if actor == companion else scale
	return actor.sprite.global_position+Vector2(point[0],point[1])*actor_scale

func set_tactical_stance(guard_strength: float = 0.0, telegraph_strength: float = 0.0, counter_flash: float = 0.0, phase_time: float = 0.0, reduced: bool = false) -> void:
	var active := guard_strength > 0.001 or telegraph_strength > 0.001 or counter_flash > 0.001
	if _base_material != null:
		if sprite.material != _base_material:
			sprite.material = _base_material
		if active:
			var tint := Color.WHITE
			if guard_strength > 0.001:
				tint = tint.lerp(Color(0.76, 0.93, 1.0, 1.0), clampf(guard_strength, 0.0, 1.0))
			if telegraph_strength > 0.001:
				var pulse := 0.8 if reduced else (0.65 + 0.35 * (0.5 + 0.5 * sin(phase_time * 8.5)))
				tint = tint.lerp(Color(1.0, 0.56, 0.56, 1.0), clampf(telegraph_strength * pulse, 0.0, 1.0))
			if counter_flash > 0.001:
				var boost := clampf(counter_flash, 0.0, 1.0)
				tint = Color(tint.r + 0.65 * boost, tint.g + 0.58 * boost, tint.b + 0.28 * boost, 1.0)
			sprite.modulate = tint
	elif active:
		if _tactical_material == null:
			_tactical_material = ShaderMaterial.new()
			_tactical_material.shader = preload("res://battle/tactical_stance.gdshader")
		_tactical_material.set_shader_parameter("guard_strength", clampf(guard_strength, 0.0, 1.0))
		_tactical_material.set_shader_parameter("telegraph_strength", clampf(telegraph_strength, 0.0, 1.0))
		_tactical_material.set_shader_parameter("counter_flash", clampf(counter_flash, 0.0, 1.0))
		_tactical_material.set_shader_parameter("phase_time", phase_time)
		_tactical_material.set_shader_parameter("reduced_effects", 1.0 if reduced else 0.0)
		if sprite.material != _tactical_material:
			sprite.material = _tactical_material
	else:
		if sprite.material != null:
			sprite.material = null
	if companion != null:
		companion.set_tactical_stance(guard_strength, telegraph_strength, counter_flash, phase_time, reduced)

func is_stationary() -> bool:
	return str(_locomotion.get("mode", "burst")) == "stationary"

func current_action() -> String:
	return _kind

func current_frame() -> int:
	return _current_frame

func _roll_fidget_cycles() -> int:
	return _fidget_cycles_override if _fidget_cycles_override > 0 else randi_range(2, 4)

func set_rest_action(action: String) -> void:
	var target := action if _animations.has(action) else "idle"
	var changed := _rest_action != target
	_rest_action = target
	if not _host_sampled and (_kind == "idle" or _kind == "sleep" or _kind in _idle_alts):
		if _kind != target and (changed or _kind != "idle" or target == "sleep"):
			play_action(target, {})

func uses_dash_glide() -> bool:
	if is_stationary(): return false
	var mode: String = _locomotion.get("mode", "burst")
	return mode == "dash" or (mode == "burst" and not _animations.has("advance"))

func set_dash_pose(skew_rad: float = 0.0, stretch: Vector2 = Vector2.ONE) -> void:
	sprite.skew = skew_rad
	var sm: float = float(_animations.get(_kind, {}).get("scale_multiplier", 1.0))
	sprite.scale = Vector2(_base_sprite_scale * sm * stretch.x, _base_sprite_scale * sm * stretch.y)
	if companion != null:
		companion.set_dash_pose(0.0, Vector2.ONE)

func sample_idle_guard() -> void:
	var rest := _rest_action if _animations.has(_rest_action) else "idle"
	if _animations.has(rest):
		_host_sampled = true
		_kind = rest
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
		var scale_ratio := maxf(0.001, absf(companion.scale.x))
		var d := distance / scale_ratio
		var total := total_distance / scale_ratio
		var stride_bonus := 2.0 * _partner_separation() / scale_ratio
		var ratio := d/maxf(1,total)
		companion.sample_locomotion(d+stride_bonus*ratio,total+stride_bonus,returning)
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

func has_action_slot(slot_name: String) -> bool:
	return _animations.has(slot_name)

func resolve_action_slot(preferred: String, fallback: String = "") -> String:
	if _animations.has(preferred):
		return preferred
	if MOVE_SLOT_FALLBACKS.has(preferred):
		for candidate in MOVE_SLOT_FALLBACKS[preferred]:
			if _animations.has(candidate):
				return candidate
	if not fallback.is_empty() and _animations.has(fallback):
		return fallback
	if _animations.has("attack") and preferred in STRIKE_SLOTS:
		return "attack"
	return _rest_action if _animations.has(_rest_action) else "idle"

func play_action(kind: String, _payload: Dictionary) -> void:
	if companion != null: companion.play_action(kind, _payload)
	if not _animations.has(kind): kind = resolve_action_slot(kind)
	_host_sampled = false
	_kind = kind
	_elapsed = 0
	if kind == "idle":
		_idle_loop_count = 0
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
	var is_strike := kind in STRIKE_SLOTS
	if companion != null:
		if not is_strike or _active_member == 1:
			var lag := 0.04 if kind == "domain" else 0.0
			var partner_elapsed := maxf(0,elapsed_ms-duration_ms*lag)/(1.0-lag)
			companion.sample_action(kind,partner_elapsed,duration_ms,first_frame)
		if is_strike and _active_member == 1: return
	var resolved := kind
	if not _animations.has(resolved):
		if MOVE_SLOT_FALLBACKS.has(resolved):
			resolved = resolve_action_slot(resolved)
		else:
			return
	if not _animations.has(resolved): return
	if elapsed_ms >= duration_ms or duration_ms <= 0:
		if _host_sampled and _kind == resolved: play_action(_rest_action, {})
		return
	_host_sampled = true
	_kind = resolved
	_finished = false
	var animation: Dictionary = _animations[resolved]
	var progress := clampf(elapsed_ms / duration_ms, 0, 1)
	if resolved in STRIKE_SLOTS and animation.has("contact_frame"):
		var contact: float = (float(animation.contact_frame)+0.1)/animation.frames.size()
		progress = lerpf(0,contact,progress*2) if progress <= 0.5 else lerpf(contact,0.999,(progress-0.5)*2)
	var start := clampi(first_frame,0,animation.frames.size()-1)
	_render(mini(start+int(floorf(progress * (animation.frames.size()-start))), animation.frames.size()-1))

func finish_sampled_action() -> void:
	if companion != null: companion.finish_sampled_action()
	if _host_sampled: play_action(_rest_action, {})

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
	if not _ensure_action_textures(action): return
	_current_frame = index
	sprite.flip_h = false
	sprite.texture = _textures[action][index]
	var sm: float = float(_animations[action].get("scale_multiplier", 1.0))
	sprite.scale = Vector2.ONE * (_base_sprite_scale * sm)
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
	var raw_idx := int(floorf(_elapsed * float(animation.fps)))
	var index := raw_idx
	if animation.loop:
		var count: int = animation.frames.size()
		index = raw_idx % count
		if _kind == "idle" and not _idle_alts.is_empty() and _rest_action == "idle":
			var loops_completed := raw_idx / count
			if loops_completed > _idle_loop_count:
				_idle_loop_count = loops_completed
				if _idle_loop_count >= _next_fidget_at:
					var valid: Array[String] = []
					for alt_name in _idle_alts:
						if _animations.has(str(alt_name)):
							valid.append(str(alt_name))
					if not valid.is_empty():
						var chosen: String = valid[randi() % valid.size()]
						_idle_loop_count = 0
						_next_fidget_at = _roll_fidget_cycles()
						play_action(chosen, {})
						return
	elif index >= animation.frames.size():
		index = animation.frames.size() - 1
		_finished = true
	_render(index)
	if _finished:
		action_finished.emit()
		if _kind != "defeat": play_action(_rest_action, {})
