extends RefCounted
## Milestone 2 headless verification: grounded 2D fighting-game choreography,
## overlapping real-time hitstop, trauma-squared camera shake, card archetypes,
## Posture Break (ROTTO!), Tag-Assist (ATTACCO LEGATO!), Rank/Element scaling,
## and pluggable Google Flow animation slots.

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var script = load("res://live/main.gd")
	var scene = script.new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "choreography"
	scene.layout_for_size(Vector2(1280, 720))

	var snap := {
		"player":{"name":"Michele Castaldo","hp":260,"maxHp":260,"attack":62,"defense":26,"speed":34},
		"enemy":{"name":"Mario Postongino","hp":240,"maxHp":240,"attack":40,"defense":20,"speed":24},
		"scene":{"zoneId":"foresta","isBoss":false},
		"playerForm":"base","phase":"normal","turn":1,"luck":0,"skill":{"name":"","cooldown":0},
		"nowMs":0,"paused":false,"outcome":"","cues":[]
	}
	var pkt := {"protocol":1,"type":"snapshot","session":"choreography","revision":1,"snapshot":snap}
	if not scene.accept_packet(pkt):
		failures.append("Choreography test baseline snapshot must be accepted")
		scene.queue_free()
		return failures

	# 1. Verify EVERY card archetype stays 100% grounded (zero goofy floating) and emits card_fx with Element & Rank!
	var archetype_cases := [
		["strike_light", "caos", 1, "#dc2626", 1600, 260, 880],
		["multi_slash", "brezza", 2, "#10b981", 1600, 260, 880],
		["strike_heavy", "estro", 3, "#f59e0b", 1600, 380, 880],
		["ranged_burst", "assoluto", 2, "#fbbf24", 1600, 320, 780],
		["stance_aura", "brezza", 2, "#10b981", 950, 200, 480],
		["guard_barrier", "estro", 1, "#f59e0b", 950, 200, 480],
		["support_pulse", "brezza", 2, "#10b981", 950, 200, 480],
		["debuff_hex", "caos", 3, "#dc2626", 950, 200, 680],
		["ultimate_overdrive", "assoluto", 3, "#fbbf24", 1900, 280, 1020],
	]
	var cue_id := 100
	var base_ms := 1000
	for tc in archetype_cases:
		var arch: String = tc[0]
		var elem: String = tc[1]
		var rk: int = tc[2]
		var exp_hex: String = tc[3]
		var dur: int = tc[4]
		var dash_off: int = tc[5]
		var fx_off: int = tc[6]
		cue_id += 1
		pkt.revision += 1
		snap.nowMs = base_ms + dash_off
		snap.cues = [{
			"id": cue_id,
			"kind": "ultimate" if arch == "ultimate_overdrive" else "skill",
			"side": "player",
			"at": base_ms,
			"duration": dur,
			"cardCast": true,
			"rank": rk,
			"animationArchetype": arch,
			"element": elem,
			"comboChainStep": 2,
			"hits": 3 if arch in ["multi_slash", "ultimate_overdrive"] else 1,
		}]
		if not scene.accept_packet(pkt):
			failures.append("Card archetype cue must be accepted: " + arch)
			continue
		if absf(scene.fighters.player.position.y - scene._homes.player.y) > 0.5:
			failures.append("Archetype must stay grounded (no vertical bounce/float): " + arch)
		if arch in ["stance_aura", "guard_barrier", "support_pulse", "debuff_hex"]:
			if scene.fighters.player.position.distance_to(scene._homes.player) > 0.5:
				failures.append("Planted archetype must stay at home spot: " + arch)
		elif arch in ["strike_light", "multi_slash", "strike_heavy", "ultimate_overdrive"]:
			var g_vis := 0
			for g in scene._motion_fx._ghosts:
				if g.visible: g_vis += 1
			if g_vis < 3:
				failures.append("Flash-step dash must display 3 fading silhouette afterimages for " + arch)
		scene._now = base_ms + fx_off
		scene._draw_cues()
		var cfx: Array = scene._tactical_fx.frame.get("card_fx", [])
		if cfx.is_empty() or str(cfx[0].get("archetype", "")) != arch:
			failures.append("Archetype must emit matching card_fx payload: " + arch)
		else:
			if str(cfx[0].get("color", "")).to_lower() != exp_hex:
				failures.append("Element accent mismatch for %s (%s): got %s" % [arch, elem, str(cfx[0].get("color", ""))])
			if int(cfx[0].get("rank", 0)) != (3 if arch == "ultimate_overdrive" else rk):
				failures.append("Rank scaling mismatch for " + arch)
		# Verify clean grounded recovery snap back to exact home spot
		scene._now = base_ms + dur
		scene._draw_cues()
		if scene.fighters.player.position != scene._homes.player:
			failures.append("Archetype must return cleanly to exact home spot at completion: " + arch)
		base_ms += dur + 500

	# 2. Posture Break (ROTTO!) crystal shatter + staggered state indicator
	cue_id += 1
	pkt.revision += 1
	snap.nowMs = base_ms + 120
	snap.enemyPostureBroken = true
	snap.cues = [{"id": cue_id, "kind": "posture-break", "side": "enemy", "at": base_ms, "duration": 950, "element": "caos"}]
	if not scene.accept_packet(pkt):
		failures.append("posture-break cue and enemyPostureBroken flag must be accepted")
	else:
		if scene._tactical_fx.frame.get("posture_breaks", []).is_empty():
			failures.append("posture-break cue must emit glass-shatter crystal shards FX")
		if scene._tactical_fx.frame.get("staggers", []).is_empty():
			failures.append("enemyPostureBroken must emit persistent stagger indicator")
		if scene._badge.text != "ROTTO!":
			failures.append("posture-break must display ROTTO! badge, got: " + scene._badge.text)
	snap.enemyPostureBroken = false

	# 3. Tag-Assist (ATTACCO LEGATO!) dynamic flash-in & cross-slash
	base_ms += 1500
	cue_id += 1
	pkt.revision += 1
	snap.nowMs = base_ms + 480
	snap.cues = [{
		"id": cue_id,
		"kind": "tag-assist",
		"side": "player",
		"at": base_ms,
		"duration": 1150,
		"allyName": "Marco Manna",
		"bonded": true,
		"element": "caos",
	}]
	if not scene.accept_packet(pkt):
		failures.append("tag-assist cue must be accepted")
	else:
		var tas: Array = scene._tactical_fx.frame.get("tag_assists", [])
		if tas.is_empty() or not bool(tas[0].get("bonded", false)):
			failures.append("tag-assist must emit bonded flash-in cross-slash FX")
		if scene._badge.text != "ATTACCO LEGATO!":
			failures.append("Bonded tag-assist must display ATTACCO LEGATO! badge, got: " + scene._badge.text)

	# 4. Pluggable Google Flow animation slots (fallback + custom override)
	var fighter = scene.fighters.player
	if fighter.resolve_action_slot("attack_1") != "attack":
		failures.append("Missing attack_1 slot must fall back cleanly to attack")
	if fighter.resolve_action_slot("attack_2") != "attack":
		failures.append("Missing attack_2 slot must fall back cleanly to attack")
	if fighter.resolve_action_slot("stance") != "idle":
		failures.append("Missing stance slot must fall back cleanly to idle")
	if fighter.resolve_action_slot("support") != "idle":
		failures.append("Missing support slot must fall back cleanly to idle")
	if fighter.resolve_action_slot("ultimate") != "attack":
		failures.append("Missing ultimate slot must fall back cleanly to attack")
	# Inject pluggable Flow slots dynamically and verify direct resolution!
	var orig_attack: Dictionary = fighter._animations.attack
	var orig_idle: Dictionary = fighter._animations.idle
	for slot_name in ["attack_1", "attack_2", "stance", "support", "ultimate"]:
		fighter._animations[slot_name] = orig_attack.duplicate(true) if slot_name in ["attack_1", "attack_2", "ultimate"] else orig_idle.duplicate(true)
		if fighter.resolve_action_slot(slot_name) != slot_name:
			failures.append("Provided Google Flow slot must resolve directly: " + slot_name)
		fighter.sample_action(slot_name, 100.0, 500.0)
		if fighter.current_action() != slot_name:
			failures.append("sample_action must play provided Google Flow slot: " + slot_name)
	for slot_name in ["attack_1", "attack_2", "stance", "support", "ultimate"]:
		fighter._animations.erase(slot_name)

	# 5. Game-Feel Headless Verification: overlapping real-time hitstop & trauma camera decay!
	scene._cam_trauma = 0.0
	scene.add_camera_trauma(0.85)
	if absf(scene._cam_trauma - 0.85) > 0.001:
		failures.append("add_camera_trauma must accumulate trauma")
	# Decay with real time over 0.55s (> 1 / 2.4 = 0.42s) -> must reach exact 0 and identity transform
	for _step in range(12):
		scene._process(0.05)
	if scene._cam_trauma != 0.0:
		failures.append("Camera trauma must decay completely to 0.0 within 1/decay seconds, got: " + str(scene._cam_trauma))
	# Flush synchronous test frame before measuring real-time hitstop timers
	await tree.process_frame
	# Overlapping hit-stops: first timer (0.06s) expires BEFORE second timer (0.18s) -> must NOT restore early!
	scene.trigger_hit_stop(0.06, 0.05)
	if absf(Engine.time_scale - 0.05) > 0.001:
		failures.append("trigger_hit_stop must slow Engine.time_scale immediately")
	await tree.create_timer(0.03, true, false, true).timeout
	scene.trigger_hit_stop(0.18, 0.05)
	await tree.create_timer(0.07, true, false, true).timeout
	if Engine.time_scale >= 0.9:
		failures.append("First hit-stop timer must NOT prematurely restore Engine.time_scale during second overlapping stop (time_scale=%s)" % str(Engine.time_scale))
	await tree.create_timer(0.16, true, false, true).timeout
	if absf(Engine.time_scale - 1.0) > 0.001:
		failures.append("Overlapping hit-stops must restore Engine.time_scale cleanly to 1.0, got: " + str(Engine.time_scale))

	# 6. Malformed Milestone 2 fields must be rejected cleanly
	for bad_cue in [
		{"id": 901, "kind": "skill", "side": "player", "at": 0, "duration": 1000, "rank": 4},
		{"id": 902, "kind": "skill", "side": "player", "at": 0, "duration": 1000, "element": "fuoco"},
		{"id": 903, "kind": "skill", "side": "player", "at": 0, "duration": 1000, "animationArchetype": "meteor_flop"},
		{"id": 904, "kind": "posture-break", "at": 0, "duration": 950},
	]:
		pkt.revision += 1
		snap.cues = [bad_cue]
		if scene.accept_packet(pkt):
			failures.append("Malformed Milestone 2 cue must be rejected: " + str(bad_cue))

	scene.queue_free()
	await tree.process_frame
	return failures
