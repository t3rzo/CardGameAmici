extends Node2D
## Two sampled silhouettes and grounded traces; no independent timer or RNG.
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

func present(actor: Node2D, direction: float, progress: float, reduced: bool, dash_boost: bool = false, tint_override: Color = Color(0, 0, 0, 0)) -> void:
	var color := tint_override if tint_override.a > 0.01 else Color(actor._locomotion.get("color","b4cedd"))
	var strength := sin(clampf(progress,0,1)*PI)
	frame = {"feet":to_local(actor.sprite.global_position),"direction":direction,"strength":strength,"color":color,"reduced":reduced,"dash_boost":dash_boost,"height":actor._base_height * absf(actor.global_transform.y.y)}
	var spacing := 30.0 if dash_boost else 18.0
	var base_alpha := 0.48 if dash_boost else 0.16
	var ghost_count := _ghosts.size() if dash_boost else mini(2, _ghosts.size())
	for index in _ghosts.size():
		var ghost: Sprite2D = _ghosts[index]
		ghost.visible = index < ghost_count and not reduced and strength > 0.08
		if not ghost.visible: continue
		ghost.texture = actor.sprite.texture
		ghost.texture_filter = actor.sprite.texture_filter
		ghost.offset = actor.sprite.offset
		ghost.scale = Vector2(actor.global_transform.x.x,actor.global_transform.y.y)*actor.sprite.scale
		ghost.skew = actor.sprite.skew * signf(actor.global_transform.x.x)
		ghost.position = to_local(actor.sprite.global_position)-Vector2(direction*(index+1)*spacing*strength,0)
		ghost.modulate = Color(color.r, color.g, color.b, base_alpha*strength/(index+1))
	queue_redraw()

func _draw() -> void:
	if frame.is_empty(): return
	var feet: Vector2 = frame.feet
	var color: Color = frame.color
	var dash_boost: bool = frame.get("dash_boost", false)
	var strength: float = float(frame.strength)
	var dir: float = float(frame.direction)
	color.a = strength * (0.22 if frame.reduced else (0.65 if dash_boost else 0.42))
	var streak_count: int = 1 if frame.reduced else (5 if dash_boost else 3)
	var body_h: float = float(frame.get("height", 120.0))
	for index in streak_count:
		var y_off: float = (-2.0 + index * 3.0) if not dash_boost else (-float(index) * body_h * 0.16)
		var start := feet + Vector2(-dir * (10.0 + index * 8.0), y_off)
		var length: float = (22.0 + strength * 54.0) if dash_boost else (12.0 + strength * 30.0)
		var width: float = (2.2 if index == 0 else 1.5) if dash_boost else 1.3
		draw_line(start, start - Vector2(dir * length, 0), color, width, true)
