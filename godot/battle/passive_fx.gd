extends Node2D
## Presentation-only passive layer. The host supplies resolved events and encounter time.
## No HP access, damage, random numbers, timers, rewards or input handling.
const COLORS := {
	"surge": Color("ffbd68"), "growth": Color("a9e775"),
	"siphon": Color("78ead0"), "ward": Color("81c5ff"), "counter": Color("e9a2ff")
}
var samples: Array[Dictionary] = []
var reduced_motion := false

func sample_events(events: Array, now_ms: float, reduce_motion := false) -> void:
	var had_samples := not samples.is_empty()
	samples.clear()
	reduced_motion = reduce_motion
	if not is_finite(now_ms) or now_ms < 0.0:
		if had_samples: queue_redraw()
		return
	var ids: Dictionary = {}
	for event in events.slice(maxi(0, events.size() - 12)):
		if not event is Dictionary or not COLORS.has(event.get("visual")): continue
		var event_id = event.get("id")
		var at = event.get("at")
		var duration = event.get("duration")
		if not (event_id is int or event_id is float) or not is_finite(float(event_id)) or event_id != floorf(float(event_id)) or event_id < 0: continue
		var key := int(event_id)
		if ids.has(key): continue
		if not (at is float or at is int) or not is_finite(float(at)) or at < 0: continue
		if not (duration is float or duration is int) or not is_finite(float(duration)) or duration <= 0 or duration > 900: continue
		if not event.get("passive_id") is String or event.passive_id.is_empty(): continue
		var age := now_ms - float(at)
		if age < 0.0 or age >= float(duration): continue
		ids[key] = true
		samples.append({"id": key, "visual": event.visual, "passive_id": event.passive_id, "progress": age / float(duration)})
	if had_samples or not samples.is_empty():
		queue_redraw()

func _draw() -> void:
	for event in samples:
		var phase: float = 0.45 if reduced_motion else event.progress
		var ink: Color = COLORS[event.visual]
		ink.a = 0.85 if reduced_motion else sin(PI * event.progress)
		var radius := 22.0 + 15.0 * phase
		match event.visual:
			"ward":
				var points := PackedVector2Array([Vector2(-22,-26),Vector2(22,-26),Vector2(20,7),Vector2(0,28),Vector2(-20,7),Vector2(-22,-26)])
				draw_polyline(points,ink,2.0,true)
				draw_line(Vector2(-9,0),Vector2(-1,8),ink,2.0,true)
				draw_line(Vector2(-1,8),Vector2(12,-10),ink,2.0,true)
			"growth":
				var rise := -8.0 * sin(PI * phase)
				for index in range(3):
					var start := Vector2(-14.0 + index * 14.0,16.0 + rise)
					draw_line(start,start + Vector2(0,-12.0-index*10),ink,5.0,true)
			"counter":
				draw_arc(Vector2.ZERO,24.0,-2.2,1.2,20,ink,2.0,true)
				draw_polyline(PackedVector2Array([Vector2(-23,-4),Vector2(-29,-15),Vector2(-14,-17)]),ink,2.0,true)
			"surge":
				draw_polyline(PackedVector2Array([Vector2(4,-28),Vector2(-14,2),Vector2(1,2),Vector2(-3,27),Vector2(16,-5),Vector2(2,-5)]),ink,2.0,true)
			"siphon":
				draw_line(Vector2(-12,0),Vector2(12,0),ink,5.0,true)
				draw_line(Vector2(0,-12),Vector2(0,12),ink,5.0,true)
		if reduced_motion: continue
		for index in range(6):
			var angle := TAU * index / 6.0
			var travel := 44.0 - 25.0 * phase if event.visual == "siphon" else radius
			var point := Vector2(cos(angle),sin(angle)) * travel
			draw_circle(point,1.5,ink)
