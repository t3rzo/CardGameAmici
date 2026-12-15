extends Node2D
## Two sampled silhouettes and grounded traces; no independent timer or RNG.
var frame: Dictionary = {}
var _ghosts: Array[Sprite2D] = []

func _ready() -> void:
	for index in 2:
		var ghost := Sprite2D.new()
		ghost.centered = false
		ghost.hide()
		add_child(ghost)
		_ghosts.append(ghost)

func clear_frame() -> void:
	frame = {}
	for ghost in _ghosts: ghost.hide()
	queue_redraw()

func present(actor: Node2D, direction: float, progress: float, reduced: bool) -> void:
	var color := Color(actor._locomotion.get("color","b4cedd"))
	var strength := sin(clampf(progress,0,1)*PI)
	frame = {"feet":to_local(actor.sprite.global_position),"direction":direction,"strength":strength,"color":color,"reduced":reduced}
	for index in _ghosts.size():
		var ghost: Sprite2D = _ghosts[index]
		ghost.visible = not reduced and strength > 0.1
		ghost.texture = actor.sprite.texture
		ghost.texture_filter = actor.sprite.texture_filter
		ghost.offset = actor.sprite.offset
		ghost.scale = Vector2(actor.global_transform.x.x,actor.global_transform.y.y)*actor.sprite.scale
		ghost.position = to_local(actor.sprite.global_position)-Vector2(direction*(index+1)*18*strength,0)
		ghost.modulate = Color(color,0.12*strength/(index+1))
	queue_redraw()

func _draw() -> void:
	if frame.is_empty(): return
	var feet: Vector2 = frame.feet
	var color: Color = frame.color
	color.a = frame.strength*(0.18 if frame.reduced else 0.42)
	for index in (1 if frame.reduced else 3):
		var start := feet+Vector2(-frame.direction*(8+index*7),-2+index*3)
		draw_line(start,start-Vector2(frame.direction*(12+frame.strength*30),0),color,1.3,true)
