extends Node2D
## Procedural tactical combat FX: Guard energy barrier, Counter burst, and Boss Telegraph warning.
## Read-only presentation sampled strictly from host snapshot + clock. Zero combat logic or RNG.

const SHIELD_CORE := Color("4ed4ff")
const SHIELD_RIM := Color("c4f6ff")
const SHIELD_GOLD := Color("ffe28a")
const COUNTER_GOLD := Color("ffde73")
const COUNTER_CYAN := Color("7beeff")
const TELEGRAPH_RED := Color("ff2e38")
const TELEGRAPH_HOT := Color("ff9d47")

var frame: Dictionary = {}

func present(value: Dictionary) -> void:
	frame = value
	queue_redraw()

func clear_frame() -> void:
	frame = {}
	queue_redraw()

func _draw() -> void:
	if frame.is_empty(): return
	var reduced: bool = frame.get("reduced", false)
	var time_s: float = float(frame.get("time_s", 0.0))

	var guards: Array = frame.get("guards", [])
	for g in guards:
		_draw_guard_shield(g, time_s, reduced)

	var telegraphs: Array = frame.get("telegraphs", [])
	for tg in telegraphs:
		_draw_boss_telegraph(tg, time_s, reduced)

	var counters: Array = frame.get("counters", [])
	for c in counters:
		_draw_counter_burst(c, reduced)

func _draw_guard_shield(g: Dictionary, time_s: float, reduced: bool) -> void:
	var origin: Vector2 = g.origin
	var facing: float = float(g.get("facing", 1.0))
	var scale_h: float = maxf(40.0, float(g.get("height", 150.0)))
	var entry: float = clampf(float(g.get("entry", 1.0)), 0.0, 1.0)
	var pulse := 1.0 if reduced else (0.90 + 0.10 * sin(time_s * 5.2))
	var expand := 1.0 if reduced else (0.72 + 0.28 * sin(minf(1.0, entry) * PI * 0.5))

	var center := origin + Vector2(facing * scale_h * 0.30, -scale_h * 0.48)
	var rx := scale_h * 0.24 * expand
	var ry := scale_h * 0.44 * expand
	var arc_center_angle := 0.0 if facing >= 0.0 else PI
	var span := PI * 0.46
	var segments := 14 if reduced else 22

	# Translucent curved barrier fill
	var poly := PackedVector2Array()
	poly.append(center - Vector2(facing * rx * 0.35, 0.0))
	for i in range(segments + 1):
		var a := arc_center_angle - span + (2.0 * span * float(i) / float(segments))
		poly.append(center + Vector2(cos(a) * rx, sin(a) * ry))
	var fill := SHIELD_CORE
	fill.a = 0.17 * pulse
	draw_colored_polygon(poly, fill)

	# Outer luminous shield arc + inner defensive rib
	var outer_pts := PackedVector2Array()
	var inner_pts := PackedVector2Array()
	for i in range(segments + 1):
		var a := arc_center_angle - span + (2.0 * span * float(i) / float(segments))
		outer_pts.append(center + Vector2(cos(a) * rx, sin(a) * ry))
		inner_pts.append(center + Vector2(cos(a) * rx * 0.80, sin(a) * ry * 0.84))
	var rim := SHIELD_RIM
	rim.a = 0.88 * pulse
	var rib := SHIELD_CORE
	rib.a = 0.52 * pulse
	draw_polyline(outer_pts, rim, maxf(2.0, scale_h * 0.022), true)
	draw_polyline(inner_pts, rib, maxf(1.2, scale_h * 0.011), true)

	# Hexagonal energy emblem near shield apex
	var hex_center := center + Vector2(facing * rx * 0.52, -ry * 0.08)
	var hex_r := scale_h * 0.105 * expand
	var hex := PackedVector2Array()
	for i in range(7):
		var a := TAU * float(i) / 6.0 + PI / 6.0
		hex.append(hex_center + Vector2(cos(a) * hex_r * 0.85, sin(a) * hex_r))
	var hex_col := SHIELD_GOLD if entry < 0.99 else SHIELD_RIM
	hex_col.a = 0.78 * pulse
	draw_polyline(hex, hex_col, maxf(1.5, scale_h * 0.013), true)

	# Ground defensive base ring
	var base_pts := PackedVector2Array()
	var base_rx := scale_h * 0.34
	var base_ry := scale_h * 0.065
	for i in range(25):
		var a := TAU * float(i) / 24.0
		base_pts.append(origin + Vector2(cos(a) * base_rx, sin(a) * base_ry))
	var base_col := SHIELD_CORE
	base_col.a = 0.55 * pulse
	draw_polyline(base_pts, base_col, maxf(1.5, scale_h * 0.012), true)

func _draw_boss_telegraph(tg: Dictionary, time_s: float, reduced: bool) -> void:
	var origin: Vector2 = tg.origin
	var scale_h: float = maxf(40.0, float(tg.get("height", 150.0)))
	var pulse := 0.85 if reduced else (0.58 + 0.42 * (0.5 + 0.5 * sin(time_s * 8.5)))
	var expand := 0.0 if reduced else fposmod(time_s * 1.45, 1.0)

	# Pulsing crimson danger ring on the ground
	var base_rx := scale_h * (0.42 + 0.08 * pulse)
	var base_ry := scale_h * (0.085 + 0.02 * pulse)
	var ring_pts := PackedVector2Array()
	for i in range(29):
		var a := TAU * float(i) / 28.0
		ring_pts.append(origin + Vector2(cos(a) * base_rx, sin(a) * base_ry))
	var ring_fill := TELEGRAPH_RED
	ring_fill.a = 0.22 * pulse
	draw_colored_polygon(ring_pts, ring_fill)
	var ring_edge := TELEGRAPH_RED
	ring_edge.a = 0.90 * pulse
	draw_polyline(ring_pts, ring_edge, maxf(2.0, scale_h * 0.018), true)

	# Expanding secondary shockwave ring (omitted in reduced motion)
	if not reduced:
		var wave_rx := scale_h * (0.38 + 0.42 * expand)
		var wave_ry := scale_h * (0.075 + 0.085 * expand)
		var wave_pts := PackedVector2Array()
		for i in range(25):
			var a := TAU * float(i) / 24.0
			wave_pts.append(origin + Vector2(cos(a) * wave_rx, sin(a) * wave_ry))
		var wave_col := TELEGRAPH_HOT
		wave_col.a = (1.0 - expand) * 0.72
		draw_polyline(wave_pts, wave_col, maxf(1.4, scale_h * 0.012), true)

	# Crimson danger aura halo around torso
	var torso := origin + Vector2(0.0, -scale_h * 0.52)
	var aura_r := scale_h * (0.42 + 0.05 * pulse)
	var aura_col := TELEGRAPH_RED
	aura_col.a = 0.55 * pulse
	draw_arc(torso, aura_r, -PI * 0.85, -PI * 0.15, 20, aura_col, maxf(2.0, scale_h * 0.016), true)
	draw_arc(torso, aura_r * 1.12, PI * 0.10, PI * 0.90, 20, Color(TELEGRAPH_HOT, 0.35 * pulse), maxf(1.4, scale_h * 0.011), true)

	# Overhead hazard warning triangle badge with "!" glyph
	var bob := 0.0 if reduced else sin(time_s * 7.0) * scale_h * 0.03
	var badge := origin + Vector2(0.0, -scale_h * 1.12 + bob)
	var tri_r := clampf(scale_h * 0.14, 14.0, 28.0)
	var tri := PackedVector2Array([
		badge + Vector2(0.0, -tri_r),
		badge + Vector2(tri_r * 0.96, tri_r * 0.74),
		badge + Vector2(-tri_r * 0.96, tri_r * 0.74),
		badge + Vector2(0.0, -tri_r),
	])
	draw_colored_polygon(tri, Color(0.14, 0.02, 0.03, 0.86))
	draw_polyline(tri, Color(TELEGRAPH_RED, 0.95), maxf(2.0, tri_r * 0.13), true)
	var mark_col := Color(1.0, 0.92, 0.55, 0.98)
	draw_line(badge + Vector2(0.0, -tri_r * 0.42), badge + Vector2(0.0, tri_r * 0.16), mark_col, maxf(2.2, tri_r * 0.16), true)
	draw_circle(badge + Vector2(0.0, tri_r * 0.44), maxf(1.8, tri_r * 0.11), mark_col)

func _draw_counter_burst(c: Dictionary, reduced: bool) -> void:
	var origin: Vector2 = c.origin
	var scale_h: float = maxf(40.0, float(c.get("height", 150.0)))
	var progress: float = clampf(float(c.get("progress", 0.0)), 0.0, 1.0)
	var strength := 0.85 if reduced else sin(progress * PI)
	if strength <= 0.01: return

	var center := origin + Vector2(0.0, -scale_h * 0.52)
	var radius := scale_h * ((0.36 if reduced else 0.22 + 0.52 * progress))
	var gold := COUNTER_GOLD
	gold.a = strength * 0.95
	var cyan := COUNTER_CYAN
	cyan.a = strength * 0.85

	# Shockwave rings
	draw_arc(center, radius, 0.0, TAU, 36, gold, maxf(2.2, scale_h * 0.022), true)
	draw_arc(center, radius * 0.74, 0.0, TAU, 28, cyan, maxf(1.5, scale_h * 0.014), true)

	# Radial starburst rays
	var ray_count := 6 if reduced else 12
	var inner_r := scale_h * 0.10
	var outer_r := scale_h * (0.42 if reduced else (0.30 + 0.48 * progress))
	for i in ray_count:
		var angle := TAU * float(i) / float(ray_count) + (0.0 if reduced else progress * 0.45)
		var dir := Vector2.from_angle(angle)
		var ray_col := gold if i % 2 == 0 else cyan
		draw_line(center + dir * inner_r, center + dir * outer_r, ray_col, maxf(1.8, scale_h * 0.016), true)

	# Crisp diagonal riposte cross-flash
	var cross_len := scale_h * (0.44 if reduced else (0.32 + 0.34 * strength))
	var flash_col := Color(1.0, 0.98, 0.88, strength * 0.92)
	draw_line(center + Vector2(-cross_len, -cross_len * 0.45), center + Vector2(cross_len, cross_len * 0.45), flash_col, maxf(2.4, scale_h * 0.020), true)
	draw_line(center + Vector2(-cross_len * 0.55, cross_len * 0.75), center + Vector2(cross_len * 0.55, -cross_len * 0.75), cyan, maxf(1.8, scale_h * 0.015), true)
