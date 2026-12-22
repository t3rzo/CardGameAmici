extends Node2D
## Cosmetic drawing only, sampled from the host presentation clock.
const GOLD := Color("f3c96f")
const CYAN := Color("86e4eb")
var frame: Dictionary = {}

func present(value: Dictionary) -> void:
	if value.is_empty() and frame.is_empty():
		return
	frame = value
	queue_redraw()

func _draw() -> void:
	if frame.is_empty(): return
	var kind: String = frame.kind
	var strength: float = frame.get("strength",1.0)
	var reduced: bool = frame.get("reduced",false)
	if kind == "impact":
		var origin: Vector2 = frame.origin
		var color := GOLD if frame.member == 0 else CYAN
		color.a = strength
		var size: float = frame.get("size",1.0)
		if frame.member == 0:
			var count := 6 if reduced else 12
			for index in count:
				var ray := Vector2.from_angle(index*TAU/count)
				draw_line(origin+ray*8*size,origin+ray*(30 if reduced else 18+32*strength)*size,color,2*size,true)
			draw_arc(origin,(20 if reduced else 12+20*strength)*size,0,TAU,40,color,2*size,true)
		else:
			for index in 3:
				draw_arc(origin+Vector2(index*4*size,0),(12+index*9)*size,-PI*0.65,PI*0.65,24,color,2*size,true)
	elif kind == "domain":
		var origins: Array = frame.origins
		var phase: float = frame.progress
		var size: float = frame.get("size",1.0)
		for member in 2:
			var origin: Vector2 = origins[member]
			var color := GOLD if member == 0 else CYAN
			color.a = strength*0.8
			var radius: float = (32 if reduced else 26+sin(phase*PI)*18)*size
			if member == 0:
				draw_arc(origin,radius,0,TAU,48,color,1.5*size,true)
				for index in 3:
					var angle: float = index*TAU/3+(0 if reduced else phase*PI)
					var p := origin+Vector2.from_angle(angle)*radius
					draw_rect(Rect2(p-Vector2.ONE*5*size,Vector2.ONE*10*size),color,false,1.5*size)
					draw_circle(p,1.5*size,color)
			else:
				for index in 3: draw_arc(origin,radius+index*5*size,-PI*0.65,PI*0.65,32,color,1.5*size,true)
	elif kind == "jackpot":
		var extent: Vector2 = frame.extent
		var elapsed: float = frame.elapsed
		for index in (8 if reduced else 24):
			# Deterministic cosmetic positions; never touch the combat RNG.
			var x := fposmod(index*97.0+sin(index+elapsed*0.3)*18,extent.x)
			var y: float = extent.y*0.15+index*7 if reduced else fposmod(index*41.0+elapsed*45,extent.y)
			draw_rect(Rect2(Vector2(x,y),Vector2(12,5)),Color(0.95,0.78,0.42,0.25),false,1)
