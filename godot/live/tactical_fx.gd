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

	var ranged_shots: Array = frame.get("ranged_shots", [])
	for shot in ranged_shots:
		_draw_ranged_shot(shot, reduced)

	var sleeps: Array = frame.get("sleeps", [])
	for z in sleeps:
		_draw_sleep_zzz(z, time_s, reduced)

	var glints: Array = frame.get("glints", [])
	for gl in glints:
		_draw_catch_glint(gl, reduced)

	var skill_fx: Array = frame.get("skill_fx", [])
	for fx in skill_fx:
		_draw_skill_fx(fx, time_s, reduced)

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

func _draw_ranged_shot(s: Dictionary, reduced: bool) -> void:
	var origin: Vector2 = s.origin
	var target: Vector2 = s.target
	var flight: float = clampf(float(s.get("flight", 0.0)), 0.0, 1.0)
	var muzzle_a: float = clampf(float(s.get("muzzle_alpha", 0.0)), 0.0, 1.0)
	var impact_a: float = clampf(float(s.get("impact_alpha", 0.0)), 0.0, 1.0)
	var sc: float = maxf(0.5, float(s.get("scale", 1.0)))

	# Muzzle flash star (6-point golden outer + crisp white core)
	if muzzle_a > 0.01:
		var r_outer := (18.0 if reduced else 24.0) * sc * (0.65 + 0.35 * muzzle_a)
		var r_inner := r_outer * 0.36
		var star := PackedVector2Array()
		for i in range(12):
			var ang := TAU * float(i) / 12.0 - PI * 0.5
			var rad := r_outer if i % 2 == 0 else r_inner
			star.append(origin + Vector2.from_angle(ang) * rad)
		draw_colored_polygon(star, Color(1.0, 0.76, 0.22, muzzle_a * 0.92))
		draw_circle(origin, r_inner * 0.95, Color(1.0, 0.99, 0.90, muzzle_a))

	# Fast bullet tracer + glowing slug
	if flight < 1.0:
		var head := origin.lerp(target, 0.55 if reduced else flight)
		var tail := origin.lerp(target, 0.0 if reduced else maxf(0.0, flight - 0.34))
		draw_line(tail, head, Color(1.0, 0.80, 0.25, 0.88), maxf(2.6, 5.0 * sc), true)
		draw_line(tail.lerp(head, 0.35), head, Color(1.0, 1.0, 0.92, 0.98), maxf(1.5, 2.5 * sc), true)
		draw_circle(head, maxf(2.8, 4.2 * sc), Color(1.0, 0.98, 0.86, 1.0))

	# Impact flash ring + 4-ray spark
	if impact_a > 0.01:
		var imp_r := (16.0 if reduced else (12.0 + 24.0 * (1.0 - impact_a))) * sc
		draw_arc(target, imp_r, 0.0, TAU, 20, Color(1.0, 0.88, 0.38, impact_a * 0.95), maxf(2.0, 3.0 * sc), true)
		var spark_r := imp_r * 1.18
		for i in range(4):
			var d := Vector2.from_angle(PI * 0.25 + PI * 0.5 * float(i))
			draw_line(target + d * (imp_r * 0.3), target + d * spark_r, Color(1.0, 0.98, 0.90, impact_a), maxf(1.6, 2.4 * sc), true)

func _draw_sleep_zzz(z: Dictionary, time_s: float, reduced: bool) -> void:
	var origin: Vector2 = z.origin
	var scale_h: float = maxf(40.0, float(z.get("height", 150.0)))
	var base := origin + Vector2(scale_h * 0.14, -scale_h * 0.96)
	var ink := Color(0.06, 0.07, 0.11, 1.0)
	var fill := Color(0.97, 0.98, 1.0, 1.0)
	for i in range(3):
		var phase := (0.28 + 0.28 * float(i)) if reduced else fposmod(time_s * 0.48 + float(i) * 0.333, 1.0)
		var alpha := 0.92 if reduced else sin(phase * PI)
		if alpha <= 0.05: continue
		var pos := base + Vector2(phase * scale_h * 0.22, -phase * scale_h * 0.34)
		var sz := clampf(scale_h * (0.065 + 0.032 * phase), 7.0, 15.0)
		var pts := PackedVector2Array([
			pos + Vector2(-sz, -sz),
			pos + Vector2(sz, -sz),
			pos + Vector2(-sz, sz),
			pos + Vector2(sz, sz),
		])
		var o_col := ink; o_col.a = alpha * 0.95
		var f_col := fill; f_col.a = alpha
		draw_polyline(pts, o_col, maxf(4.2, sz * 0.56), true)
		draw_polyline(pts, f_col, maxf(1.8, sz * 0.26), true)

func _draw_catch_glint(gl: Dictionary, reduced: bool) -> void:
	var origin: Vector2 = gl.origin
	var scale_h: float = maxf(40.0, float(gl.get("height", 150.0)))
	var frame_offset: int = int(gl.get("frame_offset", 0))
	var fade := 0.85 if reduced else (1.0 if frame_offset == 0 else 0.65)
	var major := clampf(scale_h * 0.115 * (1.0 if frame_offset == 0 else 0.65), 10.0, 22.0)
	var minor := major * 0.48
	var white := Color(1.0, 1.0, 1.0, fade)
	var tint := Color(1.0, 0.95, 0.72, fade * 0.85)
	draw_line(origin + Vector2(-major, 0.0), origin + Vector2(major, 0.0), white, 2.4, true)
	draw_line(origin + Vector2(0.0, -major), origin + Vector2(0.0, major), white, 2.4, true)
	draw_line(origin + Vector2(-minor, -minor), origin + Vector2(minor, minor), tint, 1.5, true)
	draw_line(origin + Vector2(-minor, minor), origin + Vector2(minor, -minor), tint, 1.5, true)
	draw_circle(origin, major * 0.18, white)

func _draw_skill_fx(fx: Dictionary, time_s: float, reduced: bool) -> void:
	var kind: String = str(fx.get("vfx", "slash"))
	var target: Vector2 = fx.target
	var caster: Vector2 = fx.get("caster", target)
	var scale_h: float = maxf(48.0, float(fx.get("height", 150.0)))
	var progress: float = clampf(float(fx.get("progress", 0.0)), 0.0, 1.0)
	var is_ult: bool = bool(fx.get("ultimate", false))
	var hits: int = maxi(1, int(fx.get("hits", 1)))
	var accent := Color(str(fx.get("color", "#f5b841")))
	var alpha := (0.85 if reduced else sin(progress * PI))
	if alpha <= 0.03: return
	var core := Color(1.0, 0.98, 0.92, alpha)
	var glow := Color(accent.r, accent.g, accent.b, alpha * 0.92)
	var soft := Color(accent.r, accent.g, accent.b, alpha * 0.34)
	var center := target + Vector2(0.0, -scale_h * 0.50)
	var caster_center := caster + Vector2(0.0, -scale_h * 0.50)
	var boost := 1.45 if is_ult else 1.0

	match kind:
		"slash", "flurry":
			var slash_count := maxi(hits, 3 if kind == "flurry" else 2)
			for i in range(slash_count):
				var local_p := clampf((progress * float(slash_count) - float(i) * 0.45), 0.0, 1.0)
				if local_p <= 0.01 or local_p >= 0.99: continue
				var slash_a := sin(local_p * PI)
				var angle := -0.65 + float(i) * 0.95
				var r := scale_h * (0.48 + 0.22 * local_p) * boost
				var sweep := PI * 0.72
				var pts := PackedVector2Array()
				for s in range(13):
					var a := angle - sweep * 0.5 + sweep * (float(s) / 12.0)
					pts.append(center + Vector2(cos(a) * r, sin(a) * r * 0.78))
				draw_polyline(pts, Color(accent.r, accent.g, accent.b, slash_a * 0.9), maxf(5.0, scale_h * 0.048 * boost), true)
				draw_polyline(pts, Color(1.0, 1.0, 1.0, slash_a), maxf(2.2, scale_h * 0.022 * boost), true)
		"fire":
			var r_main := scale_h * (0.28 + 0.52 * progress) * boost
			draw_circle(center, r_main * 0.55, Color(accent.r, accent.g, accent.b, alpha * 0.25))
			draw_arc(center, r_main, 0.0, TAU, 24, glow, maxf(3.5, scale_h * 0.032 * boost), true)
			draw_arc(center, r_main * 0.72, 0.0, TAU, 20, core, maxf(2.0, scale_h * 0.018), true)
			var tongues := 6 if reduced else 10
			for i in range(tongues):
				var ang := TAU * float(i) / float(tongues) + progress * 1.4
				var p1 := center + Vector2.from_angle(ang) * (r_main * 0.45)
				var p2 := center + Vector2.from_angle(ang) * (r_main * 1.18) + Vector2(0.0, -scale_h * 0.14 * progress)
				draw_line(p1, p2, glow, maxf(3.0, scale_h * 0.028), true)
		"lightning":
			var top_pt := center + Vector2(0.0, -scale_h * 1.35)
			var bolts := 2 if is_ult else 1
			for b in range(bolts):
				var pts := PackedVector2Array()
				var x_off := (float(b) - 0.5) * scale_h * 0.22 if bolts > 1 else 0.0
				for s in range(7):
					var f := float(s) / 6.0
					var zig := (1.0 if s % 2 == 0 else -1.0) * scale_h * 0.14 * sin(f * PI)
					pts.append(top_pt.lerp(center, f) + Vector2(zig + x_off, 0.0))
				draw_polyline(pts, glow, maxf(5.5, scale_h * 0.045 * boost), true)
				draw_polyline(pts, core, maxf(2.2, scale_h * 0.018 * boost), true)
			var ring_r := scale_h * (0.20 + 0.45 * progress) * boost
			draw_arc(center, ring_r, 0.0, TAU, 22, glow, maxf(2.6, scale_h * 0.022), true)
		"shatter":
			var shards := 6 if reduced else 10
			for i in range(shards):
				var ang := TAU * float(i) / float(shards) + 0.3
				var dist := scale_h * (0.14 + 0.62 * progress) * boost
				var pos := center + Vector2.from_angle(ang) * dist
				var sz := scale_h * (0.08 * (1.0 - progress * 0.45)) * boost
				var poly := PackedVector2Array([
					pos + Vector2.from_angle(ang) * sz * 1.4,
					pos + Vector2.from_angle(ang + 2.1) * sz,
					pos + Vector2.from_angle(ang - 2.1) * sz,
				])
				draw_colored_polygon(poly, glow)
				draw_polyline(poly, core, 1.5, true)
			draw_arc(center, scale_h * (0.18 + 0.36 * progress) * boost, 0.0, TAU, 18, core, maxf(2.4, scale_h * 0.02), true)
		"shield":
			var dome_r := scale_h * (0.42 + 0.18 * sin(progress * PI)) * boost
			draw_circle(caster_center, dome_r, soft)
			draw_arc(caster_center, dome_r, 0.0, TAU, 28, glow, maxf(3.2, scale_h * 0.028), true)
			var hex := PackedVector2Array()
			for i in range(7):
				var a := TAU * float(i) / 6.0 + time_s * 1.8
				hex.append(caster_center + Vector2(cos(a), sin(a)) * dome_r * 0.72)
			draw_polyline(hex, core, maxf(2.0, scale_h * 0.016), true)
		"drain":
			var orbs := 4 if reduced else 7
			for i in range(orbs):
				var orb_p := clampf(progress * 1.4 - float(i) * 0.08, 0.0, 1.0)
				var arc_y := -sin(orb_p * PI) * scale_h * (0.28 + 0.08 * float(i % 3))
				var pos := center.lerp(caster_center, orb_p) + Vector2(0.0, arc_y)
				var rad := maxf(4.0, scale_h * 0.055 * (1.0 - 0.3 * orb_p))
				draw_circle(pos, rad * 1.6, soft)
				draw_circle(pos, rad, glow)
				draw_circle(pos, rad * 0.5, core)
		_:
			# Ultimate / Burst Nova Shockwave + Starburst Rays
			var r_wave := scale_h * (0.22 + 0.85 * progress) * boost
			draw_circle(center, r_wave * 0.48, soft)
			draw_arc(center, r_wave, 0.0, TAU, 28, glow, maxf(4.4, scale_h * 0.038 * boost), true)
			draw_arc(center, r_wave * 0.68, 0.0, TAU, 24, core, maxf(2.4, scale_h * 0.022 * boost), true)
			var rays := 8 if reduced else 14
			for i in range(rays):
				var ang := TAU * float(i) / float(rays) + progress * 0.6
				var inner := center + Vector2.from_angle(ang) * (r_wave * 0.25)
				var outer := center + Vector2.from_angle(ang) * (r_wave * 1.28)
				draw_line(inner, outer, core if i % 2 == 0 else glow, maxf(2.2, scale_h * 0.022 * boost), true)
