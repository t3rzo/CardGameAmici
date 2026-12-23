extends Node2D
## Grounded 2D fighting-game flash-step afterimages (3 fading silhouettes) & kinetic speedlines.
## Sampled strictly from host clock; zero independent timers or RNG.
var frame: Dictionary = {}
var _ghosts: Array[Sprite2D] = []

func _ready() -> void:
	for index in 3:
		var ghost := Sprite2D.new()
		ghost.centered = false
		ghost.hide()
		add_child(ghost)
		_ghosts.append(ghost)

func clear_frame() -> void:
	var dirty := not frame.is_empty()
	frame = {}
	for ghost in _ghosts:
		if ghost.visible or ghost.texture != null or ghost.skew != 0.0:
			dirty = true
		ghost.skew = 0.0
		ghost.texture = null
		ghost.hide()
	if dirty:
		queue_redraw()

func present(actor: Node2D, direction: float, progress: float, reduced: bool, dash_boost: bool = false, tint_override: Color = Color(0, 0, 0, 0), rank: int = 1) -> void:
	var color := tint_override if tint_override.a > 0.01 else Color(actor._locomotion.get("color","b4cedd"))
	var strength := sin(clampf(progress, 0.0, 1.0) * PI)
	var clamped_rank := clampi(rank, 1, 3)
	frame = {
		"feet": to_local(actor.sprite.global_position),
		"direction": direction,
		"strength": strength,
		"color": color,
		"reduced": reduced,
		"dash_boost": dash_boost,
		"rank": clamped_rank,
		"height": actor._base_height * absf(actor.global_transform.y.y),
	}
	var spacing := (34.0 + float(clamped_rank - 1) * 7.0) if dash_boost else 20.0
	var base_alpha := (0.56 if clamped_rank >= 3 else 0.48) if dash_boost else 0.24
	var ghost_count := _ghosts.size() if dash_boost else mini(3, _ghosts.size())
	for index in _ghosts.size():
		var ghost: Sprite2D = _ghosts[index]
		ghost.visible = index < ghost_count and not reduced and strength > 0.06
		if not ghost.visible:
			ghost.texture = null
			continue
		ghost.texture = actor.sprite.texture
		ghost.texture_filter = actor.sprite.texture_filter
		ghost.offset = actor.sprite.offset
		ghost.scale = Vector2(actor.global_transform.x.x, actor.global_transform.y.y) * actor.sprite.scale
		ghost.skew = actor.sprite.skew * signf(actor.global_transform.x.x)
		var lag_factor := pow(float(index + 1), 1.12)
		ghost.position = to_local(actor.sprite.global_position) - Vector2(direction * lag_factor * spacing * strength, 0.0)
		var fade := base_alpha * strength / (1.0 + float(index) * 0.72)
		ghost.modulate = Color(color.r * 1.12, color.g * 1.12, color.b * 1.12, clampf(fade, 0.0, 0.78))
	queue_redraw()

func _draw() -> void:
	if frame.is_empty(): return
	var feet: Vector2 = frame.feet
	var color: Color = frame.color
	var dash_boost: bool = frame.get("dash_boost", false)
	var rank: int = int(frame.get("rank", 1))
	var strength: float = float(frame.strength)
	var dir: float = float(frame.direction)
	var reduced: bool = bool(frame.get("reduced", false))
	var body_h: float = float(frame.get("height", 120.0))

	# 1. Crisp grounded kinetic dash streaks across torso & footline
	var line_col := color
	line_col.a = strength * (0.24 if reduced else (0.72 if dash_boost else 0.46))
	var streak_count: int = 1 if reduced else ((5 + rank) if dash_boost else 4)
	for index in streak_count:
		var frac := float(index) / float(maxi(1, streak_count - 1))
		var y_off: float = (-2.0 + float(index) * 2.5) if not dash_boost else (-frac * body_h * 0.76)
		var start := feet + Vector2(-dir * (10.0 + float(index) * 9.0), y_off)
		var length: float = (28.0 + strength * (62.0 + float(rank - 1) * 14.0)) if dash_boost else (16.0 + strength * 36.0)
		var width: float = (2.8 if index == 0 else 1.7) if dash_boost else 1.5
		draw_line(start, start - Vector2(dir * length, 0.0), line_col, width, true)
		if dash_boost and not reduced and index % 2 == 0:
			var core_col := Color(1.0, 0.98, 0.92, strength * 0.52)
			draw_line(start, start - Vector2(dir * length * 0.55, 0.0), core_col, maxf(1.1, width * 0.48), true)

	# 2. Ground kick-up dust chevrons right at the feet (grounded fighter weight!)
	if dash_boost and not reduced and strength > 0.14:
		var dust_col := Color(0.95, 0.90, 0.78, strength * 0.55)
		var edge_col := Color(color.r, color.g, color.b, strength * 0.72)
		for p in range(3):
			var back := feet + Vector2(-dir * (14.0 + float(p) * 18.0), -2.0 - float(p) * 4.5)
			var sz := (7.0 + float(2 - p) * 3.5) * strength
			var puff := PackedVector2Array([
				back,
				back + Vector2(-dir * sz * 1.4, -sz * 0.75),
				back + Vector2(-dir * sz * 0.8, 0.0),
			])
			draw_colored_polygon(puff, dust_col)
			draw_polyline(puff, edge_col, 1.4, true)
