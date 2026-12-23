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
	if frame.is_empty(): return
	frame = {}
	queue_redraw()

func _draw() -> void:
	if frame.is_empty(): return
	var reduced: bool = frame.get("reduced", false)
	var time_s: float = float(frame.get("time_s", 0.0))

	var highlights: Array = frame.get("highlights", [])
	for hl in highlights:
		_draw_special_highlight(hl, time_s, reduced)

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

	var attack_fx: Array = frame.get("attack_fx", [])
	for afx in attack_fx:
		_draw_normal_attack_fx(afx, reduced)

	var hit_fx: Array = frame.get("hit_fx", [])
	for hfx in hit_fx:
		_draw_normal_hit_fx(hfx, reduced)

	var skill_fx: Array = frame.get("skill_fx", [])
	for fx in skill_fx:
		_draw_skill_fx(fx, time_s, reduced)

	var card_fx: Array = frame.get("card_fx", [])
	for cfx in card_fx:
		_draw_card_archetype_fx(cfx, time_s, reduced)

	var posture_breaks: Array = frame.get("posture_breaks", [])
	for pb in posture_breaks:
		_draw_posture_break(pb, time_s, reduced)

	var staggers: Array = frame.get("staggers", [])
	for st in staggers:
		_draw_stagger_indicator(st, time_s, reduced)

	var tag_assists: Array = frame.get("tag_assists", [])
	for ta in tag_assists:
		_draw_tag_assist(ta, time_s, reduced)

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

	# Extra Ultimate-only Anime Finisher Layer: screen-wide diagonal impact slash + crater ring!
	if is_ult:
		var fin_a := (0.75 if reduced else sin(progress * PI))
		var diag_len := scale_h * (1.25 + 0.85 * progress)
		var dir_x := 1.0 if target.x >= caster.x else -1.0
		var s_from := center + Vector2(-dir_x * diag_len * 0.65, -diag_len * 0.42)
		var s_to := center + Vector2(dir_x * diag_len * 0.65, diag_len * 0.36)
		draw_line(s_from, s_to, Color(0.06, 0.04, 0.02, fin_a * 0.82), maxf(14.0, scale_h * 0.095), true)
		draw_line(s_from, s_to, Color(accent.r, accent.g, accent.b, fin_a * 0.96), maxf(9.0, scale_h * 0.062), true)
		draw_line(s_from, s_to, Color(1.0, 0.99, 0.92, fin_a), maxf(3.8, scale_h * 0.026), true)
		# Ground crater shockwave under target
		var crx := scale_h * (0.38 + 0.92 * progress)
		var cry := scale_h * (0.08 + 0.17 * progress)
		var crater := PackedVector2Array()
		for i in range(25):
			var a := TAU * float(i) / 24.0
			crater.append(target + Vector2(cos(a) * crx, sin(a) * cry))
		draw_polyline(crater, Color(1.0, 0.88, 0.48, fin_a * 0.90), maxf(3.2, scale_h * 0.022), true)

func _draw_normal_attack_fx(afx: Dictionary, reduced: bool) -> void:
	var phase: String = str(afx.get("phase", "swing"))
	var origin: Vector2 = afx.origin
	var facing: float = float(afx.get("facing", 1.0))
	var scale_h: float = maxf(60.0, float(afx.get("height", 240.0)))
	var progress: float = clampf(float(afx.get("progress", 0.0)), 0.0, 1.0)
	var alpha := 0.82 if reduced else sin(progress * PI)
	if alpha <= 0.02:
		return
	var ink := Color(0.07, 0.05, 0.03, alpha * 0.85)
	var gold := Color(1.0, 0.84, 0.38, alpha * 0.95)
	var white := Color(1.0, 0.99, 0.94, alpha)

	if phase == "windup":
		# Crisp anime eye/weapon telegraph glint so the player immediately sees who is attacking
		var major := scale_h * (0.14 + 0.08 * alpha)
		var minor := major * 0.42
		draw_circle(origin, major * 0.24, Color(1.0, 0.86, 0.42, alpha * 0.45))
		draw_line(origin + Vector2(-major, 0.0), origin + Vector2(major, 0.0), ink, maxf(4.6, scale_h * 0.022), true)
		draw_line(origin + Vector2(0.0, -major), origin + Vector2(0.0, major), ink, maxf(4.6, scale_h * 0.022), true)
		draw_line(origin + Vector2(-major, 0.0), origin + Vector2(major, 0.0), white, maxf(2.2, scale_h * 0.011), true)
		draw_line(origin + Vector2(0.0, -major), origin + Vector2(0.0, major), white, maxf(2.2, scale_h * 0.011), true)
		draw_line(origin + Vector2(-minor, -minor), origin + Vector2(minor, minor), gold, maxf(1.6, scale_h * 0.008), true)
		draw_line(origin + Vector2(-minor, minor), origin + Vector2(minor, -minor), gold, maxf(1.6, scale_h * 0.008), true)
		return

	# Crisp directional melee swing crescent arc at strike point
	var r := scale_h * (0.28 + 0.14 * progress)
	var center := origin + Vector2(-facing * r * 0.32, 0.0)
	var start_a := (-PI * 0.44 if facing >= 0.0 else PI * 1.44)
	var end_a := (PI * 0.36 if facing >= 0.0 else PI * 0.64)
	var pts := PackedVector2Array()
	for i in range(13):
		var a := lerpf(start_a, end_a, float(i) / 12.0)
		pts.append(center + Vector2(cos(a) * r, sin(a) * r * 0.88))
	draw_polyline(pts, ink, maxf(7.5, scale_h * 0.044), true)
	draw_polyline(pts, gold, maxf(4.4, scale_h * 0.026), true)
	draw_polyline(pts, white, maxf(2.0, scale_h * 0.012), true)

func _draw_normal_hit_fx(hfx: Dictionary, reduced: bool) -> void:
	var target: Vector2 = hfx.target
	var dir: float = float(hfx.get("dir", 1.0))
	var scale_h: float = maxf(60.0, float(hfx.get("height", 240.0)))
	var progress: float = clampf(float(hfx.get("progress", 0.0)), 0.0, 1.0)
	var is_crit: bool = bool(hfx.get("critical", false))
	var strength := 0.85 if reduced else (1.0 - progress) * sin(minf(progress * 5.0, 1.0) * PI * 0.5)
	if strength <= 0.02:
		return

	var center := target + Vector2(0.0, -scale_h * 0.50)
	var boost := 1.32 if is_crit else 1.0
	var ink := Color(0.06, 0.04, 0.02, strength * 0.90)
	var hot := Color(1.0, 0.52, 0.18, strength * 0.95) if is_crit else Color(1.0, 0.80, 0.30, strength * 0.92)
	var core := Color(1.0, 0.99, 0.92, strength)

	# 1. Hand-inked comic hit-spark starburst polygon
	var outer_r := scale_h * (0.18 + 0.24 * progress) * boost
	var inner_r := outer_r * 0.42
	var star := PackedVector2Array()
	for i in range(12):
		var a := TAU * float(i) / 12.0 + 0.18
		var rad := outer_r if i % 2 == 0 else inner_r
		star.append(center + Vector2.from_angle(a) * rad)
	draw_colored_polygon(star, Color(hot.r, hot.g, hot.b, strength * 0.68))
	var star_closed := star.duplicate()
	star_closed.append(star[0])
	draw_polyline(star_closed, ink, maxf(2.4, scale_h * 0.014), true)
	draw_circle(center, inner_r * 0.85, core)

	# 2. Expanding crisp shock-ring
	var ring_r := scale_h * (0.14 + 0.34 * progress) * boost
	draw_arc(center, ring_r, 0.0, TAU, 22, hot, maxf(2.6, scale_h * 0.016 * boost), true)

	# 3. Directional flying comic impact spark needles away from attacker
	if not reduced:
		var sparks := 7 if is_crit else 5
		for i in range(sparks):
			var spread := (float(i) / float(maxi(1, sparks - 1)) - 0.5) * 1.65
			var ang := (0.0 if dir >= 0.0 else PI) + spread
			var d := Vector2.from_angle(ang)
			var p1 := center + d * (scale_h * (0.12 + 0.26 * progress) * boost)
			var p2 := center + d * (scale_h * (0.28 + 0.46 * progress) * boost)
			draw_line(p1, p2, ink, maxf(4.0, scale_h * 0.020), true)
			draw_line(p1, p2, core if i % 2 == 0 else hot, maxf(2.0, scale_h * 0.010), true)

func _draw_special_highlight(hl: Dictionary, time_s: float, reduced: bool) -> void:
	var origin: Vector2 = hl.origin
	var scale_h: float = maxf(80.0, float(hl.get("height", 280.0)))
	var progress: float = clampf(float(hl.get("progress", 0.0)), 0.0, 1.0)
	var is_ult: bool = bool(hl.get("ultimate", false))
	var accent := Color(str(hl.get("color", "#f59e0b")))
	var view: Vector2 = hl.get("view", Vector2(1280.0, 720.0))
	var env := 0.9 if reduced else clampf(sin(minf(progress * 4.8, 1.0) * PI * 0.5) * (1.0 - maxf(0.0, (progress - 0.92) / 0.08)), 0.0, 1.0)
	if env <= 0.01:
		return

	var torso := origin + Vector2(0.0, -scale_h * 0.50)
	var gold := Color(1.0, 0.88, 0.46, 1.0)
	var crimson := Color(0.95, 0.22, 0.24, 1.0)
	var white := Color(1.0, 0.99, 0.94, 1.0)
	var pulse := 0.85 if reduced else (0.76 + 0.24 * sin(time_s * (16.0 if is_ult else 11.0)))
	var intensity := (1.0 if is_ult else 0.78) * env

	# 1. Anime Radial Action Speedlines framing the zoomed caster (clear center around character!)
	if not reduced:
		var ray_count := 28 if is_ult else 16
		var inner_clear := scale_h * (0.58 if is_ult else 0.66)
		var outer_reach := maxf(view.x, view.y) * 1.25
		for i in range(ray_count):
			var fi := float(i)
			var ang := TAU * fi / float(ray_count) + sin(time_s * 4.0 + fi) * 0.025
			var d := Vector2.from_angle(ang)
			var jitter := 0.76 + 0.24 * sin(time_s * 18.0 + fi * 2.3)
			var p_in := torso + d * (inner_clear * jitter)
			var p_out := torso + d * outer_reach
			var r_col: Color
			if is_ult:
				r_col = Color(gold.r, gold.g, gold.b, 0.42 * intensity) if i % 3 == 0 else Color(crimson.r, crimson.g, crimson.b, 0.34 * intensity)
			else:
				r_col = Color(gold.r, gold.g, gold.b, 0.32 * intensity) if i % 2 == 0 else Color(accent.r, accent.g, accent.b, 0.28 * intensity)
			draw_line(p_in, p_out, r_col, maxf(2.0, scale_h * (0.014 if i % 2 == 0 else 0.008)), true)

	# 2. Ground Dust & Power Shockwave Rings under caster's feet (NO clunky magic hexagon!)
	var rx := scale_h * (0.52 + 0.10 * pulse)
	var ry := scale_h * (0.105 + 0.022 * pulse)
	var ring_pts := PackedVector2Array()
	for i in range(29):
		var a := TAU * float(i) / 28.0
		ring_pts.append(origin + Vector2(cos(a) * rx, sin(a) * ry))
	draw_colored_polygon(ring_pts, Color(accent.r, accent.g, accent.b, 0.20 * intensity))
	draw_polyline(ring_pts, Color(gold.r, gold.g, gold.b, 0.94 * intensity), maxf(2.6, scale_h * 0.016), true)

	if not reduced:
		var wave_count := 3 if is_ult else 1
		for w_i in range(wave_count):
			var wp := fposmod(progress * (3.0 if is_ult else 2.0) + float(w_i) / float(wave_count), 1.0)
			var wrx := scale_h * (0.44 + 0.78 * wp)
			var wry := scale_h * (0.09 + 0.15 * wp)
			var wpts := PackedVector2Array()
			for i in range(25):
				var a := TAU * float(i) / 24.0
				wpts.append(origin + Vector2(cos(a) * wrx, sin(a) * wry))
			var wc := crimson if (is_ult and w_i % 2 == 1) else accent
			draw_polyline(wpts, Color(wc.r, wc.g, wc.b, (1.0 - wp) * 0.88 * intensity), maxf(2.2, scale_h * 0.014), true)

	# 3. Rising Anime Flame / Energy Pillars (grander twin blazing pillars on Ultimate vs crisp sparks on Special)
	if not reduced:
		var pillar_count := 10 if is_ult else 5
		for i in range(pillar_count):
			var fi := float(i)
			var side_sign := -1.0 if i % 2 == 0 else 1.0
			var spread_x := side_sign * scale_h * (0.18 + 0.085 * float(i / 2))
			var rise := fposmod(progress * (2.8 if is_ult else 2.1) + fi * 0.19, 1.0)
			var base_y := origin.y - rise * scale_h * (1.28 if is_ult else 0.92)
			var seg_len := scale_h * (0.28 if is_ult else 0.18) * (1.0 - rise * 0.45)
			var sway := sin(time_s * 12.0 + fi * 1.7) * scale_h * 0.04
			var p_bot := Vector2(origin.x + spread_x + sway, base_y)
			var p_top := Vector2(origin.x + spread_x * 0.85 - sway, base_y - seg_len)
			var streak_a := sin(rise * PI) * intensity
			var s_col := gold if i % 3 == 0 else (crimson if is_ult else accent)
			draw_line(p_bot, p_top, Color(s_col.r, s_col.g, s_col.b, streak_a * 0.88), maxf(3.2, scale_h * (0.024 if is_ult else 0.015)), true)
			draw_line(p_bot, p_top, Color(white.r, white.g, white.b, streak_a * 0.72), maxf(1.4, scale_h * 0.008), true)

	# 4. Ultimate-ONLY crackling jagged anime lightning arcs around zoomed fighter!
	if is_ult and not reduced:
		for b in range(4):
			var fb := float(b)
			var ang0 := fb * PI * 0.5 + floorf(time_s * 14.0) * 0.45
			var start_p := torso + Vector2.from_angle(ang0) * (scale_h * 0.34)
			var end_p := torso + Vector2.from_angle(ang0 + 0.65) * (scale_h * 0.78)
			var bolt := PackedVector2Array()
			for s in range(5):
				var f := float(s) / 4.0
				var perp := (end_p - start_p).orthogonal().normalized()
				var zig := (1.0 if s % 2 == 0 else -1.0) * scale_h * 0.065 * sin(f * PI)
				bolt.append(start_p.lerp(end_p, f) + perp * zig)
			draw_polyline(bolt, Color(gold.r, gold.g, gold.b, 0.90 * intensity), maxf(3.0, scale_h * 0.018), true)
			draw_polyline(bolt, Color(white.r, white.g, white.b, 0.96 * intensity), maxf(1.4, scale_h * 0.008), true)

	# 5. Climax release burst right before the attack launches (progress 0.84..1.0)
	if progress >= 0.84:
		var bp := clampf((progress - 0.84) / 0.16, 0.0, 1.0)
		var burst_a := sin(bp * PI) * (1.0 if is_ult else 0.72)
		var burst_r := scale_h * (0.36 + (1.65 if is_ult else 1.20) * bp)
		draw_arc(torso, burst_r, 0.0, TAU, 32, Color(white.r, white.g, white.b, burst_a), maxf(4.8, scale_h * 0.036), true)
		draw_circle(torso, burst_r * 0.44, Color(gold.r, gold.g, gold.b, burst_a * (0.48 if is_ult else 0.30)))

func _element_secondary(element: String, primary: Color) -> Color:
	match element:
		"caos":
			return Color("ff6b3d")
		"brezza":
			return Color("6ee7b7")
		"estro":
			return Color("8b5cf6")
		"assoluto":
			return Color("e0f2fe")
		_:
			return Color(minf(1.0, primary.r + 0.25), minf(1.0, primary.g + 0.22), minf(1.0, primary.b + 0.18), 1.0)

func _draw_rank_overdrive_overlay(center: Vector2, scale_h: float, progress: float, rank: int, accent: Color, secondary: Color, time_s: float, reduced: bool) -> void:
	if rank < 2:
		return
	var alpha := 0.85 if reduced else sin(clampf(progress, 0.0, 1.0) * PI)
	if alpha <= 0.03:
		return
	# Rank ★2: Extra outer luminous shock ring + directional arc
	var ring_r := scale_h * (0.32 + 0.56 * progress)
	draw_arc(center, ring_r, 0.0, TAU, 28, Color(accent.r, accent.g, accent.b, alpha * 0.86), maxf(2.8, scale_h * 0.022), true)
	draw_arc(center, ring_r * 1.14, -PI * 0.45, PI * 0.45, 16, Color(secondary.r, secondary.g, secondary.b, alpha * 0.78), maxf(2.2, scale_h * 0.016), true)
	draw_arc(center, ring_r * 1.14, PI * 0.55, PI * 1.45, 16, Color(1.0, 0.99, 0.94, alpha * 0.78), maxf(1.8, scale_h * 0.013), true)
	if rank < 3:
		return
	# Rank ★3: Electric overdrive crackle + inner impact diamond burst
	var bolt_count := 3 if reduced else 6
	for b in range(bolt_count):
		var fb := float(b)
		var ang0 := TAU * fb / float(bolt_count) + floorf(time_s * 18.0) * 0.55
		var start_p := center + Vector2.from_angle(ang0) * (scale_h * 0.18)
		var end_p := center + Vector2.from_angle(ang0 + 0.36) * (scale_h * (0.58 + 0.36 * progress))
		var bolt := PackedVector2Array()
		for s in range(5):
			var f := float(s) / 4.0
			var perp := (end_p - start_p).orthogonal().normalized()
			var zig := (1.0 if s % 2 == 0 else -1.0) * scale_h * 0.065 * sin(f * PI)
			bolt.append(start_p.lerp(end_p, f) + perp * zig)
		draw_polyline(bolt, Color(secondary.r, secondary.g, secondary.b, alpha * 0.95), maxf(3.4, scale_h * 0.022), true)
		draw_polyline(bolt, Color(1.0, 0.99, 0.95, alpha), maxf(1.6, scale_h * 0.010), true)
	var dia_r := scale_h * (0.16 + 0.28 * sin(progress * PI))
	var diamond := PackedVector2Array([
		center + Vector2(0.0, -dia_r),
		center + Vector2(dia_r * 0.72, 0.0),
		center + Vector2(0.0, dia_r),
		center + Vector2(-dia_r * 0.72, 0.0),
		center + Vector2(0.0, -dia_r),
	])
	draw_polyline(diamond, Color(1.0, 0.96, 0.78, alpha * 0.92), maxf(2.4, scale_h * 0.016), true)

func _draw_card_archetype_fx(cfx: Dictionary, time_s: float, reduced: bool) -> void:
	var archetype: String = str(cfx.get("archetype", "strike_light"))
	var caster: Vector2 = cfx.caster
	var target: Vector2 = cfx.target
	var facing: float = float(cfx.get("facing", 1.0))
	var scale_h: float = maxf(64.0, float(cfx.get("height", 220.0)))
	var progress: float = clampf(float(cfx.get("progress", 0.0)), 0.0, 1.0)
	var rank: int = clampi(int(cfx.get("rank", 1)), 1, 3)
	var combo_step: int = maxi(1, int(cfx.get("combo_step", 1)))
	var hits: int = maxi(1, int(cfx.get("hits", 1)))
	var element: String = str(cfx.get("element", ""))
	var accent := Color(str(cfx.get("color", "#f5b841")))
	var secondary := _element_secondary(element, accent)
	var alpha := 0.88 if reduced else sin(progress * PI)
	if alpha <= 0.02:
		return

	var ink := Color(0.06, 0.04, 0.03, alpha * 0.90)
	var core := Color(1.0, 0.99, 0.94, alpha)
	var glow := Color(accent.r, accent.g, accent.b, alpha * 0.94)
	var sec_glow := Color(secondary.r, secondary.g, secondary.b, alpha * 0.86)
	var caster_center := caster + Vector2(0.0, -scale_h * 0.50)
	var target_center := target + Vector2(0.0, -scale_h * 0.50)
	var rank_scale := 1.0 + float(rank - 1) * 0.16

	match archetype:
		"strike_light", "multi_slash":
			# 2-3 crisp hand-inked crescent slash arcs + directional impact sparks
			var slash_count := maxi(hits, 3 if archetype == "multi_slash" else (2 if rank >= 2 else 1))
			for i in range(slash_count):
				var span_start := float(i) * (0.48 / float(maxi(1, slash_count)))
				var local_p := clampf((progress - span_start) / maxf(0.28, 0.62 - span_start * 0.35), 0.0, 1.0)
				if local_p <= 0.01 or local_p >= 0.99:
					continue
				var sa := 0.88 if reduced else sin(local_p * PI)
				var base_ang := (-0.52 + float(i) * 0.82) * facing
				var r := scale_h * (0.34 + 0.24 * local_p) * rank_scale
				var sweep := PI * 0.78
				var pts := PackedVector2Array()
				for s in range(15):
					var a := base_ang - sweep * 0.5 + sweep * (float(s) / 14.0)
					pts.append(target_center + Vector2(cos(a) * r, sin(a) * r * 0.72))
				draw_polyline(pts, Color(0.05, 0.03, 0.02, sa * 0.88), maxf(8.5, scale_h * 0.052 * rank_scale), true)
				draw_polyline(pts, Color(accent.r, accent.g, accent.b, sa * 0.95), maxf(5.2, scale_h * 0.034 * rank_scale), true)
				draw_polyline(pts, Color(1.0, 0.99, 0.94, sa), maxf(2.2, scale_h * 0.015 * rank_scale), true)
			# Crisp directional spark needles bursting past the target
			if not reduced:
				var spark_count := 6 + rank * 2
				for i in range(spark_count):
					var spread := (float(i) / float(maxi(1, spark_count - 1)) - 0.5) * 1.55
					var ang := (0.0 if facing >= 0.0 else PI) + spread
					var d := Vector2.from_angle(ang)
					var p1 := target_center + d * (scale_h * (0.10 + 0.22 * progress))
					var p2 := target_center + d * (scale_h * (0.28 + 0.44 * progress) * rank_scale)
					draw_line(p1, p2, ink, maxf(3.8, scale_h * 0.018), true)
					draw_line(p1, p2, core if i % 2 == 0 else sec_glow, maxf(1.8, scale_h * 0.009), true)
			_draw_rank_overdrive_overlay(target_center, scale_h, progress, rank, accent, secondary, time_s, reduced)

		"strike_heavy":
			# Ground crack shockwave + heavy directional smash + directional dust plume!
			# 1. Floor fissure cracks radiating under target
			var crack_reach := scale_h * (0.35 + 0.72 * clampf(progress * 1.35, 0.0, 1.0)) * rank_scale
			var crack_dirs := [-1.0, -0.58, -0.22, 0.28, 0.68, 1.0]
			for idx in range(crack_dirs.size()):
				var cd: float = crack_dirs[idx]
				var pts := PackedVector2Array()
				var steps := 4
				for s in range(steps + 1):
					var f := float(s) / float(steps)
					var zig := (1.0 if s % 2 == 0 else -1.0) * scale_h * 0.024 * f
					pts.append(target + Vector2(cd * crack_reach * f, scale_h * 0.035 * f + zig))
				draw_polyline(pts, ink, maxf(4.6, scale_h * 0.024), true)
				draw_polyline(pts, glow, maxf(2.2, scale_h * 0.012), true)
			# 2. Ground shockwave ellipse
			var grx := scale_h * (0.26 + 0.68 * progress) * rank_scale
			var gry := scale_h * (0.06 + 0.12 * progress) * rank_scale
			var ring := PackedVector2Array()
			for i in range(25):
				var a := TAU * float(i) / 24.0
				ring.append(target + Vector2(cos(a) * grx, sin(a) * gry))
			draw_polyline(ring, ink, maxf(5.5, scale_h * 0.028), true)
			draw_polyline(ring, glow, maxf(3.0, scale_h * 0.016), true)
			# 3. Heavy directional smash impact cone
			var sm_r := scale_h * (0.22 + 0.42 * progress) * rank_scale
			draw_arc(target_center, sm_r, 0.0, TAU, 24, glow, maxf(4.2, scale_h * 0.028), true)
			draw_arc(target_center, sm_r * 0.62, 0.0, TAU, 20, core, maxf(2.2, scale_h * 0.015), true)
			# 4. Directional dust plume cones shooting behind target
			if not reduced:
				for p in range(4):
					var fp := float(p)
					var base := target + Vector2(facing * scale_h * (0.14 + 0.18 * fp * progress), -scale_h * (0.06 + 0.09 * fp))
					var sz := scale_h * (0.12 + 0.08 * progress) * (1.0 - fp * 0.15)
					var plume := PackedVector2Array([
						base,
						base + Vector2(facing * sz * 1.55, -sz * 0.72),
						base + Vector2(facing * sz * 1.15, sz * 0.24),
					])
					draw_colored_polygon(plume, Color(0.94, 0.88, 0.76, alpha * 0.52))
					draw_polyline(plume, ink, maxf(2.0, scale_h * 0.010), true)
			_draw_rank_overdrive_overlay(target_center, scale_h, progress, rank, accent, secondary, time_s, reduced)

		"ranged_burst":
			# Grounded casting muzzle burst -> high-speed energy lance stream -> target explosion ring!
			var muzzle := caster_center + Vector2(facing * scale_h * 0.28, -scale_h * 0.04)
			var flight := clampf(progress / 0.56, 0.0, 1.0)
			var imp_p := clampf((progress - 0.42) / 0.58, 0.0, 1.0)
			# 1. Grounded firing recoil ring at muzzle
			if progress < 0.55:
				var mz_a := sin(clampf(progress / 0.55, 0.0, 1.0) * PI)
				var mz_r := scale_h * (0.14 + 0.18 * progress)
				draw_arc(muzzle, mz_r, 0.0, TAU, 20, Color(accent.r, accent.g, accent.b, mz_a * 0.92), maxf(3.0, scale_h * 0.020), true)
				draw_circle(muzzle, mz_r * 0.48, Color(1.0, 0.99, 0.92, mz_a * 0.90))
			# 2. High-speed energy lance + parallel energy bolts
			if flight > 0.02 and progress < 0.78:
				var beam_a := sin(clampf(progress / 0.78, 0.0, 1.0) * PI)
				var head := muzzle.lerp(target_center, 0.85 if reduced else flight)
				var tail := muzzle.lerp(target_center, 0.0 if reduced else maxf(0.0, flight - 0.58))
				draw_line(tail, head, Color(0.06, 0.04, 0.03, beam_a * 0.82), maxf(11.0, scale_h * 0.064 * rank_scale), true)
				draw_line(tail, head, Color(accent.r, accent.g, accent.b, beam_a * 0.96), maxf(7.0, scale_h * 0.042 * rank_scale), true)
				draw_line(tail.lerp(head, 0.18), head, Color(1.0, 0.99, 0.94, beam_a), maxf(3.0, scale_h * 0.018 * rank_scale), true)
				var lance_tip := PackedVector2Array([
					head + Vector2(facing * scale_h * 0.14, 0.0),
					head + Vector2(-facing * scale_h * 0.06, -scale_h * 0.065),
					head + Vector2(-facing * scale_h * 0.06, scale_h * 0.065),
				])
				draw_colored_polygon(lance_tip, Color(1.0, 0.99, 0.94, beam_a))
				if not reduced and rank >= 2:
					for lane in [-1.0, 1.0]:
						var off := Vector2(0.0, lane * scale_h * 0.12)
						draw_line(tail + off, head + off * 0.45, Color(secondary.r, secondary.g, secondary.b, beam_a * 0.85), maxf(2.4, scale_h * 0.014), true)
			# 3. Target explosion ring
			if imp_p > 0.01:
				var ex_a := 0.88 if reduced else sin(imp_p * PI)
				var ex_r := scale_h * (0.18 + 0.62 * imp_p) * rank_scale
				draw_circle(target_center, ex_r * 0.42, Color(accent.r, accent.g, accent.b, ex_a * 0.28))
				draw_arc(target_center, ex_r, 0.0, TAU, 26, Color(accent.r, accent.g, accent.b, ex_a * 0.94), maxf(4.0, scale_h * 0.028), true)
				draw_arc(target_center, ex_r * 0.65, 0.0, TAU, 20, Color(1.0, 0.99, 0.94, ex_a), maxf(2.2, scale_h * 0.015), true)
				_draw_rank_overdrive_overlay(target_center, scale_h, imp_p, rank, accent, secondary, time_s, reduced)

		"stance_aura", "guard_barrier":
			# Planted feet geometric arcane barrier & pulsing counter ring around CASTER (zero jump!)
			var expand := 1.0 if reduced else (0.72 + 0.28 * sin(minf(progress * 2.4, 1.0) * PI * 0.5))
			var dome_r := scale_h * 0.48 * expand * (1.0 + float(rank - 1) * 0.09)
			draw_circle(caster_center, dome_r, Color(accent.r, accent.g, accent.b, alpha * 0.16))
			draw_arc(caster_center, dome_r, 0.0, TAU, 32, ink, maxf(5.0, scale_h * 0.026), true)
			draw_arc(caster_center, dome_r, 0.0, TAU, 32, glow, maxf(2.8, scale_h * 0.016), true)
			# Geometric rotating octagon / hexagon frame
			var sides := 8 if archetype == "guard_barrier" else 6
			var rot := 0.0 if reduced else (time_s * 1.6 * facing)
			var poly := PackedVector2Array()
			for i in range(sides + 1):
				var a := TAU * float(i) / float(sides) + rot
				poly.append(caster_center + Vector2(cos(a), sin(a)) * (dome_r * 0.80))
			draw_polyline(poly, core, maxf(2.0, scale_h * 0.013), true)
			# Inner counter-rotating ring
			if not reduced:
				var inner_r := dome_r * 0.56
				draw_arc(caster_center, inner_r, -rot, -rot + PI * 1.45, 22, sec_glow, maxf(2.2, scale_h * 0.013), true)
			# Planted ground anchor ring under feet
			var grx := scale_h * (0.44 + 0.14 * progress)
			var gry := scale_h * (0.08 + 0.025 * progress)
			var base_ring := PackedVector2Array()
			for i in range(25):
				var a := TAU * float(i) / 24.0
				base_ring.append(caster + Vector2(cos(a) * grx, sin(a) * gry))
			draw_polyline(base_ring, glow, maxf(2.6, scale_h * 0.015), true)
			_draw_rank_overdrive_overlay(caster_center, scale_h, progress, rank, accent, secondary, time_s, reduced)

		"support_pulse":
			# Rising harmonic rings & golden/emerald runes on self
			var ring_count := 2 if reduced else (2 + rank)
			for i in range(ring_count):
				var rp := clampf(progress * 1.35 - float(i) * 0.18, 0.0, 1.0)
				if rp <= 0.01 or rp >= 0.99:
					continue
				var ra := sin(rp * PI)
				var y_lift := -rp * scale_h * 0.96
				var rx := scale_h * (0.44 - 0.10 * rp)
				var ry := scale_h * 0.085
				var hring := PackedVector2Array()
				for s in range(25):
					var a := TAU * float(s) / 24.0
					hring.append(caster + Vector2(cos(a) * rx, y_lift + sin(a) * ry))
				var rc := accent if i % 2 == 0 else secondary
				draw_polyline(hring, Color(rc.r, rc.g, rc.b, ra * 0.92), maxf(2.8, scale_h * 0.016), true)
				draw_polyline(hring, Color(1.0, 0.99, 0.92, ra * 0.72), maxf(1.3, scale_h * 0.008), true)
			# Ascending rune diamonds
			var rune_count := 4 if reduced else (5 + rank * 2)
			for i in range(rune_count):
				var fi := float(i)
				var rp := clampf(progress * 1.25 - fi * 0.06, 0.0, 1.0)
				var ra := sin(rp * PI)
				if ra <= 0.04:
					continue
				var ang := TAU * fi / float(rune_count) + (0.0 if reduced else progress * 1.4)
				var rpos := caster + Vector2(cos(ang) * scale_h * 0.34, -scale_h * (0.12 + rp * 0.85))
				var sz := scale_h * 0.055
				var dia := PackedVector2Array([
					rpos + Vector2(0.0, -sz),
					rpos + Vector2(sz * 0.65, 0.0),
					rpos + Vector2(0.0, sz),
					rpos + Vector2(-sz * 0.65, 0.0),
					rpos + Vector2(0.0, -sz),
				])
				draw_colored_polygon(dia, Color(secondary.r, secondary.g, secondary.b, ra * 0.55))
				draw_polyline(dia, Color(1.0, 0.99, 0.92, ra * 0.95), 1.6, true)

		"debuff_hex":
			# Geometric crimson/violet hex sigil locks on target then shatters!
			var hex_r := scale_h * (0.44 if progress < 0.62 else (0.44 + 0.38 * (progress - 0.62) / 0.38)) * rank_scale
			var rot := 0.0 if reduced else (progress * 1.8)
			if progress < 0.62:
				var lock_a := sin(clampf(progress / 0.62, 0.0, 1.0) * PI * 0.85)
				var hex := PackedVector2Array()
				for i in range(7):
					var a := TAU * float(i) / 6.0 + rot
					hex.append(target_center + Vector2(cos(a), sin(a)) * hex_r)
				draw_polyline(hex, Color(0.06, 0.03, 0.07, lock_a * 0.9), maxf(5.0, scale_h * 0.026), true)
				draw_polyline(hex, Color(secondary.r, secondary.g, secondary.b, lock_a * 0.95), maxf(2.6, scale_h * 0.015), true)
				# Inverted inner hex triangle
				var tri := PackedVector2Array()
				for i in range(4):
					var a := TAU * float(i) / 3.0 + PI * 0.5 - rot * 0.7
					tri.append(target_center + Vector2(cos(a), sin(a)) * (hex_r * 0.78))
				draw_polyline(tri, Color(accent.r, accent.g, accent.b, lock_a * 0.95), maxf(2.4, scale_h * 0.014), true)
			else:
				var sh_p := clampf((progress - 0.62) / 0.38, 0.0, 1.0)
				var sh_a := 1.0 - sh_p
				var shards := 6 if reduced else 10
				for i in range(shards):
					var ang := TAU * float(i) / float(shards) + 0.25
					var pos := target_center + Vector2.from_angle(ang) * (scale_h * (0.20 + 0.55 * sh_p))
					var sz := scale_h * 0.075 * (1.0 - sh_p * 0.4)
					var frag := PackedVector2Array([
						pos + Vector2.from_angle(ang) * sz * 1.4,
						pos + Vector2.from_angle(ang + 2.2) * sz * 0.85,
						pos + Vector2.from_angle(ang - 2.2) * sz * 0.85,
					])
					draw_colored_polygon(frag, Color(secondary.r, secondary.g, secondary.b, sh_a * 0.85))
					draw_polyline(frag, Color(accent.r, accent.g, accent.b, sh_a), 1.6, true)

		"ultimate_overdrive":
			# Rapid multi-impact flurry -> screen-cutting overdrive finisher slash + crater!
			var burst_angles := [-0.55, 0.48, -0.18]
			for b in range(burst_angles.size()):
				var bp := clampf((progress - float(b) * 0.16) / 0.42, 0.0, 1.0)
				if bp <= 0.01 or bp >= 0.99:
					continue
				var ba := sin(bp * PI)
				var br := scale_h * (0.38 + 0.46 * bp)
				var ang: float = burst_angles[b] * facing
				var sweep := PI * 0.86
				var pts := PackedVector2Array()
				for s in range(15):
					var a := ang - sweep * 0.5 + sweep * (float(s) / 14.0)
					pts.append(target_center + Vector2(cos(a) * br, sin(a) * br * 0.72))
				var col := accent if b % 2 == 0 else Color(1.0, 0.84, 0.34, 1.0)
				draw_polyline(pts, Color(0.05, 0.02, 0.02, ba * 0.92), maxf(11.0, scale_h * 0.068), true)
				draw_polyline(pts, Color(col.r, col.g, col.b, ba * 0.96), maxf(6.8, scale_h * 0.044), true)
				draw_polyline(pts, Color(1.0, 0.99, 0.94, ba), maxf(2.8, scale_h * 0.018), true)
			# Final Overdrive Shockwave & Diagonal Cut (progress >= 0.38)
			if progress >= 0.38:
				var fp := clampf((progress - 0.38) / 0.62, 0.0, 1.0)
				var fa := 0.90 if reduced else sin(fp * PI)
				var diag_len := scale_h * (1.35 + 0.95 * fp)
				var s_from := target_center + Vector2(-facing * diag_len * 0.68, -diag_len * 0.40)
				var s_to := target_center + Vector2(facing * diag_len * 0.68, diag_len * 0.36)
				draw_line(s_from, s_to, Color(0.06, 0.03, 0.02, fa * 0.90), maxf(16.0, scale_h * 0.105), true)
				draw_line(s_from, s_to, Color(accent.r, accent.g, accent.b, fa * 0.98), maxf(10.0, scale_h * 0.068), true)
				draw_line(s_from, s_to, Color(1.0, 0.99, 0.92, fa), maxf(4.2, scale_h * 0.028), true)
				var crx := scale_h * (0.42 + 1.05 * fp)
				var cry := scale_h * (0.09 + 0.19 * fp)
				var crater := PackedVector2Array()
				for i in range(29):
					var a := TAU * float(i) / 28.0
					crater.append(target + Vector2(cos(a) * crx, sin(a) * cry))
				draw_polyline(crater, Color(0.06, 0.03, 0.02, fa * 0.85), maxf(6.0, scale_h * 0.032), true)
				draw_polyline(crater, Color(1.0, 0.86, 0.40, fa * 0.96), maxf(3.2, scale_h * 0.020), true)
				_draw_rank_overdrive_overlay(target_center, scale_h, fp, 3, accent, secondary, time_s, reduced)

	# Combo Chain Resonance Ring (Catena Amici step >= 2)
	if combo_step >= 2 and not reduced:
		var chain_r := scale_h * (0.30 + 0.24 * progress)
		var chain_col := Color(1.0, 0.86, 0.36, alpha * 0.78) if combo_step == 2 else Color(1.0, 0.42, 0.24, alpha * 0.88)
		draw_arc(target_center, chain_r, 0.0, TAU, 24, chain_col, maxf(2.2, scale_h * 0.015), true)

func _draw_posture_break(pb: Dictionary, _time_s: float, reduced: bool) -> void:
	var origin: Vector2 = pb.origin
	var scale_h: float = maxf(64.0, float(pb.get("height", 220.0)))
	var progress: float = clampf(float(pb.get("progress", 0.0)), 0.0, 1.0)
	var strength := 0.90 if reduced else (1.0 - pow(progress, 1.5)) * sin(minf(progress * 6.0, 1.0) * PI * 0.5)
	if strength <= 0.02:
		return
	var center := origin + Vector2(0.0, -scale_h * 0.52)
	var crimson := Color(0.95, 0.18, 0.22, strength * 0.96)
	var gold := Color(1.0, 0.84, 0.32, strength * 0.96)
	var glass := Color(0.92, 0.97, 1.0, strength * 0.92)
	var ink := Color(0.07, 0.04, 0.05, strength * 0.92)

	# 1. Twin crimson-gold shockwave flash rings
	var ring_r := scale_h * (0.20 + 0.78 * progress)
	draw_arc(center, ring_r, 0.0, TAU, 32, crimson, maxf(5.0, scale_h * 0.032), true)
	draw_arc(center, ring_r * 0.76, 0.0, TAU, 28, gold, maxf(3.0, scale_h * 0.020), true)

	# 2. Dramatic glass-shatter crystal shards bursting outward!
	var shard_count := 8 if reduced else 14
	for i in range(shard_count):
		var fi := float(i)
		var ang := TAU * fi / float(shard_count) + 0.22 * sin(fi * 1.7)
		var speed_var := 0.75 + 0.45 * fposmod(fi * 0.37, 1.0)
		var dist := scale_h * (0.14 + 0.76 * progress * speed_var)
		var grav_drop := scale_h * 0.18 * progress * progress
		var pos := center + Vector2.from_angle(ang) * dist + Vector2(0.0, grav_drop)
		var sz := scale_h * (0.095 + 0.035 * fposmod(fi * 0.61, 1.0)) * (1.0 - progress * 0.35)
		var spin := ang + progress * (2.6 if i % 2 == 0 else -2.2)
		var shard := PackedVector2Array([
			pos + Vector2.from_angle(spin) * sz * 1.45,
			pos + Vector2.from_angle(spin + 1.85) * sz * 0.62,
			pos + Vector2.from_angle(spin + 3.10) * sz * 0.90,
			pos + Vector2.from_angle(spin - 1.55) * sz * 0.58,
		])
		var fill := gold if i % 3 == 0 else (crimson if i % 3 == 1 else glass)
		fill.a = strength * 0.84
		draw_colored_polygon(shard, fill)
		var closed := shard.duplicate()
		closed.append(shard[0])
		draw_polyline(closed, ink, maxf(2.0, scale_h * 0.011), true)
		draw_line(shard[0], shard[2], Color(1.0, 1.0, 1.0, strength * 0.85), 1.4, true)

	# 3. Shatter fracture lightning lines across torso
	if progress < 0.55:
		var fa := 1.0 - progress / 0.55
		for k in range(3):
			var base_a := -PI * 0.65 + float(k) * 0.72
			var p0 := center + Vector2.from_angle(base_a) * (scale_h * 0.42)
			var p1 := center + Vector2.from_angle(base_a + PI) * (scale_h * 0.42)
			var mid := center + Vector2.from_angle(base_a + 1.5) * (scale_h * 0.08)
			draw_polyline(PackedVector2Array([p0, mid, p1]), Color(1.0, 0.98, 0.92, fa * 0.96), maxf(3.2, scale_h * 0.018), true)

func _draw_stagger_indicator(st: Dictionary, time_s: float, reduced: bool) -> void:
	var origin: Vector2 = st.origin
	var scale_h: float = maxf(64.0, float(st.get("height", 220.0)))
	var pulse := 0.85 if reduced else (0.68 + 0.32 * sin(time_s * 7.5))
	var crimson := Color(0.95, 0.24, 0.22, 0.82 * pulse)
	var gold := Color(1.0, 0.82, 0.30, 0.92 * pulse)
	# Cracked ground stance ring
	var rx := scale_h * 0.38
	var ry := scale_h * 0.075
	for seg in range(4):
		var a0 := float(seg) * PI * 0.5 + 0.14
		var a1 := a0 + PI * 0.34
		var pts := PackedVector2Array()
		for i in range(7):
			var a := lerpf(a0, a1, float(i) / 6.0)
			pts.append(origin + Vector2(cos(a) * rx, sin(a) * ry))
		draw_polyline(pts, crimson, maxf(2.4, scale_h * 0.014), true)
	# Floating cracked posture shards orbiting above head
	var halo := origin + Vector2(0.0, -scale_h * 1.02)
	for i in range(3):
		var ang := TAU * float(i) / 3.0 + (0.0 if reduced else time_s * 3.4)
		var pos := halo + Vector2(cos(ang) * scale_h * 0.22, sin(ang) * scale_h * 0.055)
		var sz := clampf(scale_h * 0.045, 5.0, 11.0)
		var shard := PackedVector2Array([
			pos + Vector2(0.0, -sz),
			pos + Vector2(sz * 0.7, 0.0),
			pos + Vector2(0.0, sz),
			pos + Vector2(-sz * 0.7, 0.0),
		])
		draw_colored_polygon(shard, gold)
		draw_polyline(shard, Color(0.08, 0.03, 0.03, 0.9), 1.4, true)

func _draw_tag_assist(ta: Dictionary, _time_s: float, reduced: bool) -> void:
	var active_pos: Vector2 = ta.active_pos
	var target_pos: Vector2 = ta.target_pos
	var facing: float = float(ta.get("facing", 1.0))
	var scale_h: float = maxf(64.0, float(ta.get("height", 220.0)))
	var progress: float = clampf(float(ta.get("progress", 0.0)), 0.0, 1.0)
	var bonded: bool = bool(ta.get("bonded", false))
	var accent := Color(str(ta.get("color", "#fbbf24")))
	var alpha := 0.90 if reduced else sin(progress * PI)
	if alpha <= 0.02:
		return

	var assist_entry := active_pos + Vector2(-facing * scale_h * 0.42, 0.0)
	var strike_spot := target_pos + Vector2(-facing * scale_h * 0.26, 0.0)
	var target_center := target_pos + Vector2(0.0, -scale_h * 0.50)
	var active_center := active_pos + Vector2(0.0, -scale_h * 0.50)
	var gold := Color(1.0, 0.86, 0.36, alpha)
	var ink := Color(0.06, 0.04, 0.03, alpha * 0.92)
	var core := Color(1.0, 0.99, 0.94, alpha)

	# 1. Dynamic flash-in warp pillar & kinetic striker dash beside active fighter
	var striker_pos := assist_entry
	if progress < 0.28:
		var p := clampf(progress / 0.28, 0.0, 1.0)
		striker_pos = assist_entry.lerp(strike_spot, 1.0 - pow(1.0 - p, 3.6))
		# Flash-in vertical warp streaks at entry
		var wa := 1.0 - p
		for k in range(3):
			var x_off := (float(k) - 1.0) * scale_h * 0.09
			draw_line(assist_entry + Vector2(x_off, -scale_h * 1.15), assist_entry + Vector2(x_off, 0.0), Color(accent.r, accent.g, accent.b, wa * 0.85), maxf(3.0, scale_h * 0.020), true)
	elif progress < 0.72:
		striker_pos = strike_spot
	else:
		var p := clampf((progress - 0.72) / 0.28, 0.0, 1.0)
		striker_pos = strike_spot.lerp(assist_entry + Vector2(-facing * scale_h * 0.35, 0.0), pow(p, 2.2))

	# Kinetic fighting-game flash silhouette & trailing speedlines
	var s_center := striker_pos + Vector2(0.0, -scale_h * 0.48)
	if not reduced:
		for g in range(3):
			var ga := alpha * (0.48 / float(g + 1))
			var g_pos := s_center + Vector2(-facing * scale_h * 0.10 * float(g + 1), 0.0)
			var dash_tri := PackedVector2Array([
				g_pos + Vector2(facing * scale_h * 0.24, -scale_h * 0.10),
				g_pos + Vector2(-facing * scale_h * 0.16, -scale_h * 0.34),
				g_pos + Vector2(-facing * scale_h * 0.22, scale_h * 0.30),
			])
			draw_colored_polygon(dash_tri, Color(accent.r, accent.g, accent.b, ga))

	# 2. Golden Bond Resonance Tether ('ATTACCO LEGATO!') connecting active fighter & bench striker
	if bonded:
		draw_line(active_center, s_center, Color(1.0, 0.84, 0.32, alpha * 0.65), maxf(3.2, scale_h * 0.018), true)
		draw_line(active_center, s_center, Color(1.0, 0.99, 0.92, alpha * 0.85), maxf(1.4, scale_h * 0.008), true)

	# 3. Quick explosive cross-slash X-burst across target (progress 0.26..0.78)
	if progress >= 0.24 and progress <= 0.82:
		var xp := clampf((progress - 0.24) / 0.58, 0.0, 1.0)
		var xa := 0.90 if reduced else sin(xp * PI)
		var len_x := scale_h * (0.46 + 0.44 * xp) * (1.22 if bonded else 1.0)
		var a1 := target_center + Vector2(-len_x, -len_x * 0.56)
		var b1 := target_center + Vector2(len_x, len_x * 0.56)
		var a2 := target_center + Vector2(-len_x * 0.88, len_x * 0.62)
		var b2 := target_center + Vector2(len_x * 0.88, -len_x * 0.62)
		draw_line(a1, b1, Color(0.05, 0.03, 0.02, xa * 0.9), maxf(11.0, scale_h * 0.064), true)
		draw_line(a1, b1, Color(accent.r, accent.g, accent.b, xa * 0.96), maxf(6.6, scale_h * 0.038), true)
		draw_line(a1, b1, Color(1.0, 0.99, 0.94, xa), maxf(2.6, scale_h * 0.016), true)
		draw_line(a2, b2, Color(0.05, 0.03, 0.02, xa * 0.9), maxf(11.0, scale_h * 0.064), true)
		draw_line(a2, b2, gold if bonded else Color(accent.r, accent.g, accent.b, xa * 0.92), maxf(6.6, scale_h * 0.038), true)
		draw_line(a2, b2, core, maxf(2.6, scale_h * 0.016), true)
		draw_arc(target_center, scale_h * (0.18 + 0.52 * xp), 0.0, TAU, 24, gold if bonded else Color(accent.r, accent.g, accent.b, xa * 0.88), maxf(2.8, scale_h * 0.018), true)
