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
@onready var sprite: Sprite2D = $Sprite

func configure(info: Dictionary) -> void:
	_base_height = float(info.base_height)
	_animations = info.animations
	var texture: Texture2D = load(info.texture)
	for kind in _animations:
		var textures: Array = []
		for frame in _animations[kind].frames:
			var atlas := AtlasTexture.new()
			atlas.atlas = texture
			atlas.region = Rect2(frame.region[0], frame.region[1], frame.region[2], frame.region[3])
			textures.append(atlas)
		_textures[kind] = textures
	play_action("idle", {})
	queue_redraw()

func _draw() -> void:
	var points := PackedVector2Array()
	for index in 24:
		var angle := TAU * index / 24.0
		points.append(Vector2(cos(angle) * 62, sin(angle) * 11))
	draw_colored_polygon(points, Color(0.02, 0.025, 0.02, 0.38))

func set_display_height(height: float) -> void:
	scale = Vector2.ONE * height / _base_height

func play_action(kind: String, _payload: Dictionary) -> void:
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

# Pose and travel are sampled by the same presentation clock. No second timer.
func sample_action(kind: String, elapsed_ms: float, duration_ms: float) -> void:
	if not _animations.has(kind): return
	if elapsed_ms >= duration_ms or duration_ms <= 0:
		if _host_sampled and _kind == kind: play_action("idle", {})
		return
	_host_sampled = true
	_kind = kind
	_finished = false
	var animation: Dictionary = _animations[kind]
	var progress := clampf(elapsed_ms / duration_ms, 0, 1)
	_render(mini(int(floorf(progress * animation.frames.size())), animation.frames.size()-1))

func finish_sampled_action() -> void:
	if _host_sampled: play_action("idle", {})

func _render(index: int) -> void:
	if not _textures.has(_kind): return
	sprite.texture = _textures[_kind][index]
	var offset_data: Array = _animations[_kind].frames[index].offset
	sprite.offset = Vector2(offset_data[0], offset_data[1])

func _process(delta: float) -> void:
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
