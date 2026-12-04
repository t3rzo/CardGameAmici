extends Node2D

signal action_finished
var playback_speed := 1.0
var suspended := false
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
var _contact_reach := 70.0
var _partner_spacing := 36.0
var _attack_contact_progress := 0.5
@onready var sprite: Sprite2D = $Sprite

func configure(info: Dictionary) -> void:
	_textures.clear()
	_contact_reach = float(info.get("contact_reach",70.0))
	_partner_spacing = float(info.get("partner_spacing",36.0))
	_attack_contact_progress = float(info.get("attack_contact_progress",0.5))
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR if info.get("texture_filter","") == "linear" else CanvasItem.TEXTURE_FILTER_NEAREST
	sprite.material = null
	if info.get("powered_material",false):
		var powered := ShaderMaterial.new()
		powered.shader = load("res://battle/original_powered.gdshader")
		sprite.material = powered
	_base_height = float(info.base_height)
	_animations = info.animations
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

func add_partner(info: Dictionary) -> void:
	companion = load("res://battle/fighter.tscn").instantiate()
	companion.name = "Cesarini"
	add_child(companion)
	companion.configure(info)
	companion.position.x = -_partner_spacing
	sprite.position.x = _partner_spacing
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
	_shadow_drop = maxf(0,home.y-position.y)/scale.y
	queue_redraw()
	if companion == null: return
	companion._shadow_drop = _shadow_drop if _active_member == 1 else 0.0
	companion.queue_redraw()
	var local_travel := (position-home)/scale
	sprite.position = Vector2(_partner_spacing,0) - (local_travel if _active_member == 1 else Vector2.ZERO)
	companion.position = Vector2(-_partner_spacing+2*_partner_spacing*amount if _active_member == 1 else -_partner_spacing,0) - (local_travel if _active_member == 0 else Vector2.ZERO)
	queue_redraw()

func contact_offset() -> Vector2:
	return Vector2(_partner_spacing*scale.x,0) if companion != null else Vector2.ZERO

func attack_reach() -> float:
	return (companion._contact_reach if companion != null and _active_member == 1 else _contact_reach)*scale.x

func attack_contact_progress() -> float:
	return companion._attack_contact_progress if companion != null and _active_member == 1 else _attack_contact_progress

# Distance drives footfalls, so slowing the approach cannot make the feet skate.
func sample_locomotion(distance: float, total_distance: float, returning: bool) -> void:
	if companion != null and _active_member == 1:
		var ratio := distance/maxf(1,total_distance)
		companion.sample_locomotion(distance+2*_partner_spacing*ratio,total_distance+2*_partner_spacing,returning)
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

func set_display_height(height: float) -> void:
	scale = Vector2.ONE * height / _base_height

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
		if kind=="defeat":
			_host_sampled = true
			_kind = kind
			_finished = true
			_render(_animations[kind].frames.size()-1)
			return
		if _host_sampled and _kind == kind: play_action("idle", {})
		return
	_host_sampled = true
	_kind = kind
	_finished = false
	var animation: Dictionary = _animations[kind]
	var progress := clampf(elapsed_ms / duration_ms, 0, 1)
	var start := clampi(first_frame,0,animation.frames.size()-1)
	_render(mini(start+int(floorf(progress * (animation.frames.size()-start))), animation.frames.size()-1))

func finish_sampled_action() -> void:
	if companion != null: companion.finish_sampled_action()
	if _host_sampled: play_action("idle", {})

func _render(index: int) -> void:
	if not _textures.has(_kind): return
	sprite.flip_h = false
	sprite.texture = _textures[_kind][index]
	var offset_data: Array = _animations[_kind].frames[index].offset
	sprite.offset = Vector2(offset_data[0], offset_data[1])

func _process(delta: float) -> void:
	if companion != null:
		companion.suspended = suspended
		companion.playback_speed = playback_speed
	if suspended or _host_sampled or _animations.is_empty() or _finished: return
	_elapsed += minf(delta, 0.1) * playback_speed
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
