extends Node2D
## Lightweight living 2D RPG map atmosphere layer (sunbeams, drifting leaves/petals,
## waterfall mist, sparkling sea glints, gliding seabirds, tower sparks, royal embers).
## Zero per-frame allocations; strictly cosmetic and respects reduced_effects / suspended.

var zone_id := "foresta"
var is_boss := false
var phase := "normal"
var reduced_effects := false
var suspended := false
var stage_size := Vector2(1280.0, 720.0)
var ground_y := 615.0

var _time := 0.0
var _motes: Array[Dictionary] = []

func _ready() -> void:
	_seed_motes()

func _seed_motes() -> void:
	_motes.clear()
	for i in 22:
		var fi := float(i)
		_motes.append({
			"nx": fposmod(fi * 0.371 + 0.07, 1.0),
			"ny": fposmod(fi * 0.619 + 0.11, 1.0),
			"speed": 0.018 + fposmod(fi * 0.137, 0.036),
			"sway": 0.6 + fposmod(fi * 0.43, 1.4),
			"phase": fi * 1.73,
			"size": 2.2 + fposmod(fi * 1.19, 3.8),
			"kind": i % 3,
		})

func configure(p_zone_id: String, p_is_boss: bool, p_phase: String) -> void:
	if zone_id == p_zone_id and is_boss == p_is_boss and phase == p_phase:
		return
	zone_id = p_zone_id
	is_boss = p_is_boss
	phase = p_phase
	queue_redraw()

func set_stage_metrics(view: Vector2, ground: float) -> void:
	if stage_size == view and absf(ground_y - ground) < 0.5:
		return
	stage_size = view
	ground_y = ground
	queue_redraw()

func _process(delta: float) -> void:
	if suspended or not is_visible_in_tree():
		return
	if reduced_effects:
		return
	_time += minf(delta, 0.05)
	queue_redraw()

func _draw() -> void:
	if stage_size.x <= 1.0 or stage_size.y <= 1.0:
		return
	var w := stage_size.x
	var h := stage_size.y
	var t := 0.0 if reduced_effects else _time
	var horizon := ground_y - h * 0.16

	if phase in ["domain", "jackpot"]:
		_draw_domain_atmosphere(w, h, t)
		return

	match zone_id:
		"foresta", "prova":
			_draw_sunbeams(w, h, t, Color(1.0, 0.92, 0.62, 0.11 if not is_boss else 0.16), 3)
			_draw_mist_band(w, horizon, h * 0.11, t, Color(0.74, 0.98, 0.92, 0.11))
			_draw_floating_motes(w, h, t, Color(0.98, 0.92, 0.55, 0.58), Color(0.45, 0.90, 0.46, 0.62), false)
		"città":
			_draw_sunbeams(w, h, t, Color(1.0, 0.85, 0.52, 0.10 if not is_boss else 0.15), 2)
			_draw_floating_motes(w, h, t, Color(1.0, 0.86, 0.58, 0.52), Color(0.95, 0.46, 0.58, 0.62), false)
		"torre":
			_draw_sunbeams(w, h, t, Color(0.98, 0.86, 0.56, 0.09 if not is_boss else 0.14), 3)
			_draw_clouds(w, h * 0.24, t, Color(1.0, 0.97, 0.90, 0.10))
			_draw_floating_motes(w, h, t, Color(1.0, 0.84, 0.40, 0.64), Color(0.66, 0.90, 1.0, 0.45), true)
		"lungomare":
			_draw_sunbeams(w, h, t, Color(1.0, 0.90, 0.58, 0.10 if not is_boss else 0.16), 2)
			_draw_sea_glints(w, ground_y - h * 0.11, h * 0.09, t)
			_draw_seabirds(w, h * 0.22, t)
			_draw_floating_motes(w, h, t, Color(1.0, 0.94, 0.72, 0.46), Color(0.60, 0.95, 0.96, 0.45), false)
		"trono":
			_draw_sunbeams(w, h, t, Color(1.0, 0.84, 0.46, 0.11 if not is_boss else 0.18), 3)
			_draw_floating_motes(w, h, t, Color(1.0, 0.74, 0.30, 0.68), Color(0.96, 0.34, 0.24, 0.65), true)
		_:
			_draw_sunbeams(w, h, t, Color(1.0, 0.90, 0.62, 0.09), 2)
			_draw_floating_motes(w, h, t, Color(1.0, 0.90, 0.58, 0.48), Color(0.75, 0.92, 0.72, 0.45), false)

	# Boss stage warm rim tension glow + subtle sunlit cobblestone warmth on ground
	if is_boss:
		var pulse := 0.85 if reduced_effects else (0.72 + 0.28 * sin(t * 2.4))
		draw_rect(Rect2(0.0, 0.0, w, h * 0.07), Color(0.82, 0.22, 0.14, 0.12 * pulse))
		draw_rect(Rect2(0.0, ground_y - 6.0, w, h - ground_y + 6.0), Color(0.95, 0.54, 0.18, 0.08 * pulse))

	# Soft multi-step feathered RPG atmosphere framing (zero hard horizontal seam lines)
	for s in 5:
		var frac := float(s) / 5.0
		var band_a := (1.0 - frac) * 0.045
		draw_rect(Rect2(0.0, frac * h * 0.14, w, h * 0.03), Color(0.06, 0.04, 0.02, band_a))
		var bot_y := ground_y + frac * (h - ground_y)
		draw_rect(Rect2(0.0, bot_y, w, (h - ground_y) * 0.22), Color(0.06, 0.04, 0.02, frac * 0.055))

func _draw_sunbeams(w: float, h: float, t: float, col: Color, count: int) -> void:
	for i in count:
		var fi := float(i)
		var sway := sin(t * (0.45 + fi * 0.13) + fi * 1.9) * (w * 0.022)
		var top_x := w * (0.62 + fi * 0.14) + sway
		var top_w := w * (0.045 + fi * 0.012)
		var bot_x := top_x - w * 0.26
		var bot_w := top_w * 2.35
		var alpha_pulse := 0.78 + 0.22 * sin(t * (0.7 + fi * 0.2) + fi)
		var c := Color(col.r, col.g, col.b, col.a * alpha_pulse)
		var poly := PackedVector2Array([
			Vector2(top_x, -10.0),
			Vector2(top_x + top_w, -10.0),
			Vector2(bot_x + bot_w, ground_y + 24.0),
			Vector2(bot_x, ground_y + 24.0),
		])
		draw_colored_polygon(poly, c)

func _draw_mist_band(w: float, y: float, band_h: float, t: float, col: Color) -> void:
	for i in 5:
		var fi := float(i)
		var cx := fposmod(w * (fi * 0.23) + t * (10.0 + fi * 3.0), w + 180.0) - 90.0
		var cy := y + sin(t * 0.7 + fi * 1.4) * (band_h * 0.18)
		var r := band_h * (0.72 + 0.18 * sin(fi * 2.1))
		draw_circle(Vector2(cx, cy), r, Color(col.r, col.g, col.b, col.a * 0.55))

func _draw_clouds(w: float, y: float, t: float, col: Color) -> void:
	for i in 4:
		var fi := float(i)
		var cx := fposmod(w * (fi * 0.28) + t * (7.0 + fi * 2.0), w + 220.0) - 110.0
		var cy := y + sin(fi * 1.8) * 18.0
		draw_rect(Rect2(cx - 56.0, cy - 8.0, 112.0, 16.0), col)
		draw_rect(Rect2(cx - 34.0, cy - 16.0, 68.0, 12.0), Color(col.r, col.g, col.b, col.a * 0.85))

func _draw_sea_glints(w: float, y: float, band_h: float, t: float) -> void:
	var count := 8 if reduced_effects else 18
	for i in count:
		var fi := float(i)
		var gx := w * (0.34 + fposmod(fi * 0.097 + sin(t * 0.4 + fi) * 0.012, 0.62))
		var gy := y + fposmod(fi * 0.37, 1.0) * band_h
		var shimmer := 0.5 + 0.5 * sin(t * (2.6 + fposmod(fi, 2.0)) + fi * 2.3)
		if shimmer < 0.25:
			continue
		var half_len := (6.0 + 12.0 * shimmer) * (w / 1280.0)
		draw_line(
			Vector2(gx - half_len, gy),
			Vector2(gx + half_len, gy),
			Color(0.95, 0.99, 1.0, 0.38 * shimmer),
			maxf(1.5, 2.2 * (h_scale())),
			true
		)

func _draw_seabirds(w: float, base_y: float, t: float) -> void:
	var count := 2 if reduced_effects else 3
	for i in count:
		var fi := float(i)
		var bx := fposmod(w * (0.18 + fi * 0.27) + t * (16.0 + fi * 4.5), w + 120.0) - 60.0
		var by := base_y + sin(t * 1.1 + fi * 2.1) * 12.0 + fi * 14.0
		var flap := sin(t * (5.2 + fi * 0.7) + fi * 1.3) * 4.5
		var span := 8.5 + fi * 1.5
		var bird_col := Color(0.16, 0.14, 0.12, 0.55)
		draw_line(Vector2(bx - span, by - flap), Vector2(bx, by), bird_col, 1.8, true)
		draw_line(Vector2(bx, by), Vector2(bx + span, by - flap), bird_col, 1.8, true)

func _draw_floating_motes(w: float, h: float, t: float, primary: Color, secondary: Color, rising: bool) -> void:
	var limit := 8 if reduced_effects else _motes.size()
	var sc := h_scale()
	for i in limit:
		var m: Dictionary = _motes[i]
		var sp := float(m.speed)
		var ph := float(m.phase)
		var ny: float = fposmod(float(m.ny) + (-t * sp if rising else t * sp * 0.65), 1.0)
		var nx: float = fposmod(float(m.nx) + sin(t * float(m.sway) + ph) * 0.025 + (t * 0.008 if not rising else 0.0), 1.0)
		var px := nx * w
		var py := ny * (ground_y + h * 0.06)
		var blink := 0.55 + 0.45 * sin(t * 2.4 + ph)
		var col := primary if int(m.kind) != 2 else secondary
		col.a *= blink
		var r := float(m.size) * sc
		if int(m.kind) == 2 and not rising:
			# Tilted drifting leaf / petal diamond
			var ang := t * 1.3 + ph
			var d := Vector2.from_angle(ang) * r * 1.45
			var perp := Vector2(-d.y, d.x) * 0.48
			var leaf := PackedVector2Array([
				Vector2(px, py) - d,
				Vector2(px, py) + perp,
				Vector2(px, py) + d,
				Vector2(px, py) - perp,
			])
			draw_colored_polygon(leaf, col)
		else:
			draw_circle(Vector2(px, py), r * 1.55, Color(col.r, col.g, col.b, col.a * 0.25))
			draw_circle(Vector2(px, py), r * 0.72, col)

func _draw_domain_atmosphere(w: float, h: float, t: float) -> void:
	var c := Color(0.98, 0.80, 0.34, 0.55) if phase == "jackpot" else Color(0.42, 0.88, 1.0, 0.48)
	_draw_floating_motes(w, h, t * 1.5, c, Color(1.0, 0.94, 0.72, 0.62), true)

func h_scale() -> float:
	return clampf(stage_size.y / 720.0, 0.55, 1.45)
