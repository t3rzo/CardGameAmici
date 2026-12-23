extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var script = load("res://live/main.gd")
	if script == null: return ["Live renderer is missing"]
	var failures: Array[String] = []
	var scene = script.new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "test"
	if not scene.snapshot.is_empty() or scene.get_node_or_null("Audio") != null: failures.append("Live scene must start empty and silent")
	var s := {"player":{"name":"Ugo e Cesarini","hp":410,"maxHp":450,"attack":91,"defense":80,"speed":81},"enemy":{"name":"Matteo Iazzetta","hp":260,"maxHp":260,"attack":61,"defense":30,"speed":44},"phase":"normal","turn":6,"luck":75,"skill":{"name":"Scudo","cooldown":2},"nowMs":100,"paused":false,"outcome":"","cues":[{"id":1,"kind":"attack","side":"player","at":100,"duration":350}]}
	var packet := {"protocol":1,"type":"snapshot","session":"test","revision":1,"snapshot":s}
	if not scene.accept_packet(packet): failures.append("Live renderer must accept its host snapshot")
	if scene.snapshot.player.hp != 410 or scene.snapshot.enemy.maxHp != 260 or scene.fighters.size() != 2: failures.append("Real encounter stats and two identities must be retained")
	if scene.fighters.player.get_node_or_null("Cesarini") == null: failures.append("Both duo members must exist as separate sprite actors")
	if scene.accept_packet(packet): failures.append("Repeated revisions must be rejected")
	packet = packet.duplicate(true)
	packet.revision = 2
	packet.session = "old"
	if scene.accept_packet(packet): failures.append("Old sessions must be rejected")
	packet.session = "test"
	packet.snapshot.paused = true
	scene.accept_packet(packet)
	if not scene.fighters.player.suspended: failures.append("Host pause must suspend fighters")
	packet.revision = 3
	packet.snapshot.cues = [{"id":2,"kind":"domain","at":0,"duration":2500}]
	packet.snapshot.nowMs = 1800
	packet.snapshot.paused = false
	scene.accept_packet(packet)
	if not scene.find_children("*","VideoStreamPlayer",true,false).is_empty(): failures.append("Domain must use the two sprites, never a video player")
	# The body pose and root must share the host clock, including the recovery endpoint.
	var movement = script.new()
	tree.root.add_child(movement)
	await tree.process_frame
	movement.session = "motion"
	var motion_packet := {"protocol":1,"type":"snapshot","session":"motion","revision":1,"snapshot":s.duplicate(true)}
	motion_packet.snapshot.nowMs = 0
	motion_packet.snapshot.cues = [{"id":10,"kind":"attack","side":"player","at":0,"duration":350}]
	movement.accept_packet(motion_packet)
	var support_home: Vector2 = movement.fighters.player.companion.global_position
	var lead_home: Vector2 = movement.fighters.player.sprite.global_position
	movement._now = 120
	movement._draw_cues()
	if absf(movement.fighters.player.position.y-movement._homes.player.y)>0.01: failures.append("Approach root must stay grounded instead of hopping into the attack")
	if movement.fighters.player._kind != "advance": failures.append("Approach must use the new grounded burst before the punch")
	movement._now = 175
	movement._draw_cues()
	if movement.fighters.player.companion.global_position.distance_to(support_home)>0.01: failures.append("Supporting Cesarini must remain at home while Ugo attacks")
	movement._now = 10
	movement._draw_cues()
	if movement.fighters.player.position.distance_to(movement._homes.player) > 0.01: failures.append("Attack must anticipate before translating the root")
	movement._now = 250
	movement._draw_cues()
	var held_texture = movement.fighters.player.sprite.texture
	movement.fighters.player._process(0.1)
	if movement.fighters.player.sprite.texture != held_texture: failures.append("Host-sampled poses must not advance on an independent fighter clock")
	movement._now = 349
	movement._draw_cues()
	if movement.fighters.player.position.distance_to(movement._homes.player) > 0.1: failures.append("Recovery must decelerate into home without a last-frame snap")
	movement._now = 350
	movement._draw_cues()
	if movement.fighters.player._kind != "idle": failures.append("Pose must recover to idle when the host cue finishes")
	if movement.fighters.player.position != movement._homes.player: failures.append("Completed root must return exactly to home")
	motion_packet.revision = 2
	motion_packet.snapshot.cues[0].id = 11
	movement.accept_packet(motion_packet)
	movement._now = 175
	movement._draw_cues()
	if movement.fighters.player.sprite.global_position.distance_to(lead_home)>0.01: failures.append("Supporting Ugo must remain at home while Cesarini attacks")
	if movement.fighters.player.companion._kind != "attack" or movement.fighters.player._kind != "idle": failures.append("The second attack must animate Cesarini independently")
	if movement.fighters.player.companion.global_position.distance_to(support_home)<20: failures.append("Cesarini must advance independently toward the enemy")
	movement.queue_free()
	var contact = script.new()
	tree.root.add_child(contact)
	await tree.process_frame
	contact.session = "contact"
	var contact_packet := {"protocol":1,"type":"snapshot","session":"contact","revision":1,"snapshot":s.duplicate(true)}
	contact_packet.snapshot.nowMs = 0
	contact_packet.snapshot.cues = [{"id":40,"kind":"attack","side":"player","at":0,"duration":1600},{"id":41,"kind":"impact","side":"enemy","at":880,"duration":600}]
	contact.accept_packet(contact_packet)
	var guard_pixels: PackedByteArray = contact.fighters.enemy.sprite.texture.get_image().get_data()
	if contact.fighters.enemy._kind == "hit": failures.append("Future impact must not start the defender reaction during wind-up")
	contact_packet.revision = 2
	contact_packet.snapshot.nowMs = 880
	contact.accept_packet(contact_packet)
	if contact.fighters.enemy._kind != "hit": failures.append("Deferred impact must start once at contact, not be discarded as already seen")
	if contact.fighters.enemy.sprite.texture.get_image().get_data() == guard_pixels: failures.append("Reaction must be visibly different from guard on the contact frame, not25ms later")
	var strike_texture = contact.fighters.player.sprite.texture
	contact._now = 920
	contact._draw_cues()
	if contact.fighters.player.sprite.texture.region != strike_texture.region: failures.append("Strike pose must hold briefly at contact before recovery")
	contact.queue_free()
	var reflected = script.new()
	tree.root.add_child(reflected)
	await tree.process_frame
	reflected.session = "reflected"
	var reflected_packet := {"protocol":1,"type":"snapshot","session":"reflected","revision":1,"snapshot":s.duplicate(true)}
	reflected_packet.snapshot.nowMs = 880
	reflected_packet.snapshot.cues = [{"id":50,"kind":"attack","side":"enemy","at":0,"duration":1600}]
	reflected.accept_packet(reflected_packet)
	var fall_position: Vector2 = reflected.fighters.enemy.position
	reflected_packet.revision = 2
	reflected_packet.snapshot.nowMs = 1000
	reflected_packet.snapshot.enemy.hp = 0
	reflected_packet.snapshot.outcome = "victory"
	reflected.accept_packet(reflected_packet)
	reflected._now = 1300
	reflected._draw_cues()
	if reflected.fighters.enemy._kind != "defeat": failures.append("Reflected lethal damage must not turn the defeated attacker back into a runner")
	if reflected.fighters.enemy.position.distance_to(fall_position)>0.01: failures.append("Defeated attacker must fall at contact instead of returning or snapping home")
	reflected.queue_free()
	packet.revision = -1
	if scene.accept_packet(packet): failures.append("Negative revisions must be rejected")
	packet.revision = 4
	packet.snapshot.cues = [{"id":3,"kind":"slot","at":0,"duration":3000,"reels":"malformed"}]
	if scene.accept_packet(packet): failures.append("Malformed slot payload must be rejected")
	var resumed = script.new()
	tree.root.add_child(resumed)
	await tree.process_frame
	resumed.session = "resume"
	var resume_packet := {"protocol":1,"type":"snapshot","session":"resume","revision":1,"snapshot":s.duplicate(true)}
	resume_packet.snapshot.nowMs = 250
	resume_packet.snapshot.cues = [{"id":8,"kind":"attack","side":"player","at":0,"duration":350}]
	resumed.accept_packet(resume_packet)
	var meta = JSON.parse_string(FileAccess.get_file_as_string("res://assets/battle/manifest.json"))
	if resumed.fighters.player._kind != "retreat" or resumed.fighters.player.sprite.flip_h: failures.append("Reconnect during recovery must restore the guarded backstep without turning away")
	resumed.queue_free()
	var opening = script.new()
	tree.root.add_child(opening)
	await tree.process_frame
	opening.session = "opening"
	resume_packet.session = "opening"
	resume_packet.snapshot.nowMs = 50
	resume_packet.snapshot.cues = [{"id":9,"kind":"domain","at":0,"duration":2500}]
	opening.accept_packet(resume_packet)
	if not opening.find_children("*","VideoStreamPlayer",true,false).is_empty(): failures.append("Even first snapshots must have no domain film")
	opening.queue_free()
	var maps = script.new()
	tree.root.add_child(maps)
	await tree.process_frame
	maps.session = "maps"
	var map_packet := {"protocol":1,"type":"snapshot","session":"maps","revision":1,"snapshot":s.duplicate(true)}
	map_packet.snapshot.cues = []
	for item in [
		["città",false,"normal","","citta-normal"],
		["città",false,"domain","","domain"],
		["città",false,"rest","","citta-normal"],
		["foresta",true,"normal","","foresta-boss"],
		["foresta",true,"jackpot","","domain"],
		["foresta",true,"jackpot","victory","foresta-boss"],
	]:
		map_packet.revision += 1
		map_packet.snapshot.scene = {"zoneId":item[0],"isBoss":item[1]}
		map_packet.snapshot.phase = item[2]
		map_packet.snapshot.outcome = item[3]
		if not maps.accept_packet(map_packet): failures.append("Valid themed scene must be accepted")
		var texture = maps._arena.get_node("Backdrop").texture
		var expected: String = "res://assets/battle/arena-atlas.png" if item[4]=="domain" else "res://assets/battle/maps/%s.png" % item[4]
		var actual: String = texture.atlas.resource_path if texture is AtlasTexture else texture.resource_path
		if actual != expected: failures.append("Zone/boss/domain restore mismatch: " + str(item))
	for invalid in [null,[],"città",{}, {"zoneId":"missing","isBoss":false},{"zoneId":"foresta","isBoss":"true"}]:
		map_packet.revision += 1
		map_packet.snapshot.scene = invalid
		if maps.accept_packet(map_packet): failures.append("Malformed scene metadata must be rejected: " + str(invalid))
	map_packet.revision += 1
	map_packet.snapshot.erase("scene")
	map_packet.snapshot.phase = "normal"
	map_packet.snapshot.outcome = ""
	if not maps.accept_packet(map_packet): failures.append("Legacy scene-less packet must remain compatible")
	var legacy_texture = maps._arena.get_node("Backdrop").texture
	if legacy_texture.resource_path != "res://assets/battle/maps/foresta-normal.png": failures.append("Legacy scene must restore forest normal")
	maps.queue_free()
	var mario = script.new()
	tree.root.add_child(mario)
	await tree.process_frame
	mario.session = "mario"
	var mario_packet := {"protocol":1,"type":"snapshot","session":"mario","revision":1,"snapshot":s.duplicate(true)}
	mario_packet.snapshot.enemy.name = "Mario Postongino"
	mario_packet.snapshot.nowMs = 250
	mario_packet.snapshot.cues = [{"id":30,"kind":"attack","side":"enemy","at":0,"duration":500}]
	if not mario.accept_packet(mario_packet):
		failures.append("Mario must accept a real host snapshot")
	else:
		var mario_meta: Dictionary = mario._meta.fighters.get("mario",{})
		if mario_meta.is_empty(): failures.append("Mario sprite metadata is missing")
		else:
			if not mario.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("mario-attack.png"): failures.append("Mario must use his own illustrated attack atlas")
			if mario.fighters.enemy._kind != "attack" or mario.fighters.enemy.sprite.texture.region == Rect2(0,0,320,320): failures.append("Mario must visibly wind up after locomotion and before contact")
			if mario_meta.animations.idle.fps != 10 or mario_meta.animations.defeat.fps != 16: failures.append("Mario idle and defeat must use the requested moderate slowdown")
		mario._now = 340
		mario._draw_cues()
		if mario.fighters.enemy._kind != "attack": failures.append("Mario strike must remain visible through the strike window")
		mario._now = 499
		mario._draw_cues()
		if mario.fighters.enemy._kind != "advance": failures.append("Mario return settle must hold advance guard until 500ms without flashing attack")
		mario._now = 500
		mario._draw_cues()
		if mario.fighters.enemy._kind != "idle" or mario.fighters.enemy.position != mario._homes.enemy: failures.append("Mario must recover to home and idle at500ms")
		mario_packet.revision = 2
		mario_packet.snapshot.enemy.name = "Unknown"
		if mario.accept_packet(mario_packet): failures.append("Unlisted enemies must remain rejected")
	mario.queue_free()
	var pvp = script.new()
	tree.root.add_child(pvp)
	await tree.process_frame
	pvp.session = "pvp-ghost"
	var pvp_snapshot := {
		"player":{"name":"Michele Castaldo","hp":220,"maxHp":220,"attack":45,"defense":22,"speed":30},
		"enemy":{"name":"Michele Castaldo","hp":220,"maxHp":220,"attack":45,"defense":22,"speed":30},
		"scene":{"zoneId":"prova","isBoss":false},
		"playerForm":"base","phase":"normal","turn":1,"luck":0,"skill":{"name":"","cooldown":0},
		"nowMs":320,"paused":false,"outcome":"",
		"cues":[{"id":1,"kind":"attack","side":"enemy","at":0,"duration":1600}]
	}
	var pvp_packet := {"protocol":1,"type":"snapshot","session":"pvp-ghost","revision":1,"snapshot":pvp_snapshot}
	if not pvp.accept_packet(pvp_packet):
		failures.append("Ghost PvP mirror match must be accepted")
	else:
		var bg_tex = pvp._arena.get_node("Backdrop").texture
		if bg_tex == null or bg_tex.resource_path != "res://assets/battle/maps/prova-normal.png":
			failures.append("Ghost PvP must load the prova arena backdrop")
		if pvp.fighters.player.facing != 1.0 or pvp.fighters.player.scale.x <= 0:
			failures.append("Player playable fighter must face right")
		if pvp.fighters.enemy.facing != -1.0 or pvp.fighters.enemy.scale.x >= 0 or pvp.fighters.enemy.scale.y <= 0:
			failures.append("Enemy playable fighter must be mirrored horizontally to face left without vertical flip")
		if pvp.fighters.enemy.position.x >= pvp._homes.enemy.x:
			failures.append("Mirrored enemy playable fighter must advance left toward the player")
		if not pvp._motion_fx._ghosts.is_empty() and pvp._motion_fx._ghosts[0].visible:
			if pvp._motion_fx._ghosts[0].scale.x >= 0 or pvp._motion_fx._ghosts[0].scale.y <= 0:
				failures.append("Mirrored enemy motion ghost must preserve negative X and positive Y scale")
		for view in [Vector2(316,240),Vector2(358,280),Vector2(1280,720)]:
			pvp.layout_for_size(view)
			var eb: Vector2 = pvp.fighters.enemy.horizontal_bounds()
			if pvp._homes.enemy.x + eb.y * pvp.fighters.enemy.scale.y > view.x - 6:
				failures.append("Mirrored enemy playable fighter must fit inside arena right edge at " + str(view))
			if pvp._homes.enemy.x + eb.x * pvp.fighters.enemy.scale.y < pvp._homes.player.x:
				failures.append("Mirrored enemy playable fighter must stay to the right of the player at " + str(view))
		pvp_packet.revision = 2
		pvp_snapshot.player.name = "Antonio Marino"
		pvp_snapshot.enemy.name = "Michele e Bruno"
		pvp_snapshot.nowMs = 880
		pvp_snapshot.cues = [{"id":2,"kind":"attack","side":"enemy","at":0,"duration":1600}]
		if not pvp.accept_packet(pvp_packet):
			failures.append("Ghost PvP duo opponent Michele e Bruno must be accepted")
		else:
			if pvp.fighters.enemy.companion == null or pvp.fighters.enemy.companion.name != "Bruno":
				failures.append("Enemy Michele e Bruno must spawn Bruno partner")
			if pvp.fighters.enemy.facing != -1.0 or pvp.fighters.enemy.scale.x >= 0:
				failures.append("Enemy duo must face left toward player")
		pvp_packet.revision = 3
		pvp_snapshot.enemy.name = "Ugo e Cesarini"
		pvp_snapshot.nowMs = 880
		pvp_snapshot.cues = [{"id":3,"kind":"attack","side":"enemy","at":0,"duration":1600}]
		if not pvp.accept_packet(pvp_packet) or pvp.fighters.enemy.companion == null or pvp.fighters.enemy.companion.name != "Cesarini":
			failures.append("Enemy Ugo e Cesarini must spawn Cesarini partner")
		pvp_packet.revision = 4
		pvp_snapshot.enemy.name = "Michele Castaldo"
		pvp_snapshot.enemyForm = "ssj3"
		pvp_snapshot.nowMs = 800
		pvp_snapshot.cues = [{"id":4,"kind":"attack","side":"enemy","at":0,"duration":1600}]
		if not pvp.accept_packet(pvp_packet) or pvp._enemy_key != "michele_ss3" or not pvp._blast.visible or pvp._blast.scale.x >= 0:
			failures.append("Enemy Michele Risveglio must render powered form with mirrored ki blast")
		pvp_packet.revision = 5
		pvp_snapshot.erase("enemyForm")
		pvp_snapshot.enemy.name = "Stepan Maksyimiv"
		pvp_snapshot.cues = []
		if pvp.accept_packet(pvp_packet):
			failures.append("Characters without Godot sprites must be rejected cleanly")
	pvp.queue_free()
	var dummy_scene = script.new()
	tree.root.add_child(dummy_scene)
	await tree.process_frame
	dummy_scene.session = "training-dummy"
	var dummy_snapshot := {
		"player":{"name":"Marco Manna","hp":240,"maxHp":240,"attack":60,"defense":24,"speed":40},
		"enemy":{"name":"Avversario di prova","hp":100000,"maxHp":100000,"attack":80,"defense":30,"speed":40},
		"scene":{"zoneId":"prova","isBoss":false},
		"playerForm":"base","phase":"normal","turn":1,"luck":0,"skill":{"name":"","cooldown":0},
		"nowMs":0,"paused":false,"outcome":"",
		"cues":[]
	}
	var dummy_packet := {"protocol":1,"type":"snapshot","session":"training-dummy","revision":1,"snapshot":dummy_snapshot}
	if not dummy_scene.accept_packet(dummy_packet):
		failures.append("Training dummy must be accepted in prova zone")
	else:
		if dummy_scene._enemy_key != "dummy":
			failures.append("Training dummy must resolve to dummy fighter key")
		if not dummy_scene.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("dummy-idle.png"):
			failures.append("Training dummy must render dummy-idle.png on idle")
		dummy_packet.revision = 2
		dummy_snapshot.nowMs = 200
		dummy_snapshot.cues = [{"id":10,"kind":"impact","side":"enemy","at":0,"duration":600}]
		if not dummy_scene.accept_packet(dummy_packet) or not dummy_scene.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("dummy-hit.png"):
			failures.append("Training dummy must play dummy-hit.png on impact")
		dummy_packet.revision = 3
		dummy_snapshot.nowMs = 880
		dummy_snapshot.cues = [{"id":11,"kind":"attack","side":"enemy","at":0,"duration":1600}]
		if not dummy_scene.accept_packet(dummy_packet) or not dummy_scene.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("dummy-attack.png"):
			failures.append("Training dummy must play dummy-attack.png when attacking")
		if absf(dummy_scene.fighters.enemy.position.x - dummy_scene._homes.enemy.x) > 0.01:
			failures.append("Training dummy attack must remain stationary at home")
		if dummy_scene._tactical_fx.frame.get("ranged_shots", []).is_empty():
			failures.append("Training dummy attack must emit procedural ranged shot FX at frame 9")
		# Dormant sleep state + return directly to sleep after hit
		dummy_packet.revision = 4
		dummy_snapshot.nowMs = 2200
		dummy_snapshot.cues = []
		dummy_snapshot.enemyDormant = true
		if not dummy_scene.accept_packet(dummy_packet) or dummy_scene.fighters.enemy.current_action() != "sleep":
			failures.append("Training dummy must enter sleep state when enemyDormant is true")
		elif not dummy_scene.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("dummy-sleep.png"):
			failures.append("Training dummy must render dummy-sleep.png while dormant")
		elif dummy_scene._tactical_fx.frame.get("sleeps", []).is_empty():
			failures.append("Training dummy must emit procedural Zzz FX while sleeping")
		dummy_packet.revision = 5
		dummy_snapshot.nowMs = 2400
		dummy_snapshot.cues = [{"id":12,"kind":"impact","side":"enemy","at":2200,"duration":600}]
		if not dummy_scene.accept_packet(dummy_packet) or not dummy_scene.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("dummy-hit.png"):
			failures.append("Dormant training dummy must play dummy-hit.png on impact")
		if not dummy_scene._tactical_fx.frame.get("sleeps", []).is_empty():
			failures.append("Dormant training dummy must hide Zzz FX while taking a hit")
		dummy_packet.revision = 6
		dummy_snapshot.nowMs = 3100
		dummy_snapshot.cues = []
		if not dummy_scene.accept_packet(dummy_packet) or dummy_scene.fighters.enemy.current_action() != "sleep":
			failures.append("Dormant training dummy must return directly to sleep after hit finishes")
		elif dummy_scene._tactical_fx.frame.get("sleeps", []).is_empty():
			failures.append("Dormant training dummy must resume Zzz FX after hit finishes")
		# idle_alts fidget scheduler: trigger after 2 cycles, emit catch glint on f15, return to idle, and interrupt on sleep
		dummy_packet.revision = 7
		dummy_snapshot.nowMs = 3200
		dummy_snapshot.enemyDormant = false
		if not dummy_scene.accept_packet(dummy_packet) or dummy_scene.fighters.enemy.current_action() != "idle":
			failures.append("Training dummy must wake to idle when enemyDormant is false")
		dummy_scene.fighters.enemy._fidget_cycles_override = 2
		dummy_scene.fighters.enemy.play_action("idle", {})
		dummy_scene.fighters.enemy._next_fidget_at = 2
		var entered_fidget := false
		for _step in 55:
			dummy_scene.fighters.enemy._process(0.1)
			if dummy_scene.fighters.enemy.current_action() == "idle_alt":
				entered_fidget = true
				break
		if not entered_fidget or not dummy_scene.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("dummy-idle-alt.png"):
			failures.append("Training dummy idle_alts scheduler must trigger dummy-idle-alt.png after 2 idle loops")
		else:
			dummy_scene.fighters.enemy.play_action_at("idle_alt", 14000.0 / 18.0 + 5.0)
			dummy_scene._draw_cues()
			if dummy_scene._tactical_fx.frame.get("glints", []).is_empty():
				failures.append("Training dummy idle_alt frame 14 must emit catch glint FX")
			for _end_step in 20:
				dummy_scene.fighters.enemy._process(0.1)
				if dummy_scene.fighters.enemy.current_action() == "idle":
					break
			if dummy_scene.fighters.enemy.current_action() != "idle":
				failures.append("Training dummy idle_alt must return cleanly to idle after finishing")
			# Instant interruption from active fidget into dormant sleep
			dummy_scene.fighters.enemy.play_action("idle_alt", {})
			dummy_packet.revision = 8
			dummy_snapshot.nowMs = 3600
			dummy_snapshot.enemyDormant = true
			if not dummy_scene.accept_packet(dummy_packet) or dummy_scene.fighters.enemy.current_action() != "sleep":
				failures.append("Training dummy idle_alt must be interrupted immediately by sleep")
		# KO defeat: clear sleep/telegraph FX, freeze on frame 23, keep scale_multiplier
		dummy_packet.revision = 9
		dummy_snapshot.nowMs = 4000
		dummy_snapshot.outcome = "victory"
		dummy_snapshot.cues = []
		if not dummy_scene.accept_packet(dummy_packet) or dummy_scene.fighters.enemy._kind != "defeat":
			failures.append("Training dummy must play defeat animation on victory")
		else:
			if not dummy_scene._tactical_fx.frame.get("sleeps", []).is_empty():
				failures.append("Training dummy must clear Zzz FX on KO defeat")
			for _ko_step in 25:
				dummy_scene.fighters.enemy._process(0.1)
			dummy_scene._draw_cues()
			if dummy_scene.fighters.enemy.current_frame() != 23 or not dummy_scene.fighters.enemy._finished:
				failures.append("Training dummy defeat must freeze permanently on frame 23")
			if absf(dummy_scene.fighters.enemy.sprite.scale.x - 0.38) > 0.005:
				failures.append("Training dummy defeat must preserve Marco-standard scale=0.38")
	dummy_scene.queue_free()
	await _test_modular_composer(tree, script, failures)
	await _test_multi_pack_queue(tree, script, failures)
	await _test_tactical_stance_and_fx(tree, script, failures)
	await _test_special_highlight_and_scale(tree, script, failures)
	await _test_vram_lazy_loading_and_eviction(tree, script, failures)
	scene.queue_free()
	await tree.process_frame
	return failures

func _test_modular_composer(tree: SceneTree, script, failures: Array[String]) -> void:
	var comp = script.new()
	tree.root.add_child(comp)
	await tree.process_frame
	comp.session = "composer"
	var snap := {
		"player":{"name":"Bruno Silvati","hp":300,"maxHp":300,"attack":55,"defense":40,"speed":28},
		"enemy":{"name":"Matteo Iazzetta","hp":260,"maxHp":260,"attack":61,"defense":30,"speed":44},
		"scene":{"zoneId":"foresta","isBoss":false},
		"playerForm":"base","phase":"normal","turn":1,"luck":0,"skill":{"name":"","cooldown":0},
		"nowMs":0,"paused":false,"outcome":"","cues":[]
	}
	var pkt := {"protocol":1,"type":"snapshot","session":"composer","revision":1,"snapshot":snap}
	# 1. Newly unlocked solo cards
	for solo_case in [
		["Bruno Silvati", "duo_bruno", "bruno-idle.png"],
		["Ugo Verola", "ugo", "ugo-idle.png"],
		["Umberto Cesarini", "cesarini", "cesarini-idle.png"],
	]:
		pkt.revision += 1
		snap.player.name = solo_case[0]
		if not comp.accept_packet(pkt):
			failures.append("Solo card must be accepted: " + solo_case[0])
		else:
			if comp._player_key != solo_case[1] or comp.fighters.player.companion != null:
				failures.append("Solo card must have exact lead and no companion: " + solo_case[0])
			if not comp.fighters.player.sprite.texture.atlas.resource_path.ends_with(solo_case[2]):
				failures.append("Solo card must render its own atlas: " + solo_case[0])
	# 2. Newly unlocked Comune/Non-Comune/Raro composed duos
	for duo_case in [
		["Marco e Bruno", "marco_pasta", "Bruno"],
		["Michele e Antonio", "michele_base", "Antonio"],
		["Antonio e Bruno", "antonio", "Bruno"],
		["Michele e Ugo", "michele_base", "Ugo"],
	]:
		pkt.revision += 1
		snap.player.name = duo_case[0]
		snap.nowMs = 0
		snap.cues = []
		if not comp.accept_packet(pkt):
			failures.append("Composed duo card must be accepted: " + duo_case[0])
			continue
		var lead = comp.fighters.player
		var partner = lead.companion
		if comp._player_key != duo_case[1] or partner == null or partner.name != duo_case[2]:
			failures.append("Composed duo must configure lead and partner: " + duo_case[0])
			continue
		# Height parity (especially critical for mixed-scale Michele 394px + Antonio/Ugo 128px)
		comp.layout_for_size(Vector2(1280, 720))
		var lead_h: float = lead._base_height * absf(lead.scale.y)
		var partner_h: float = partner._base_height * absf(lead.scale.y * partner.scale.y)
		if absf(lead_h - partner_h) > 1.0:
			failures.append("Composed duo partner display height must match lead for " + duo_case[0])
		# Mobile layout fit
		for view in [Vector2(316, 240), Vector2(358, 280)]:
			comp.layout_for_size(view)
			var pb: Vector2 = lead.horizontal_bounds()
			if comp._homes.player.x + pb.x * lead.scale.y < 6.0:
				failures.append("Composed duo must fit narrow arena left edge for " + duo_case[0])
		# Alternating attacks: attack 1 = lead, attack 2 = partner
		comp.layout_for_size(Vector2(1280, 720))
		pkt.revision += 1
		snap.nowMs = 880
		snap.cues = [{"id": pkt.revision * 10, "kind": "attack", "side": "player", "at": 0, "duration": 1600}]
		comp.accept_packet(pkt)
		if lead._active_member != 0:
			failures.append("Composed duo first attack must use lead actor: " + duo_case[0])
		pkt.revision += 1
		snap.nowMs = 2880
		snap.cues = [{"id": pkt.revision * 10, "kind": "attack", "side": "player", "at": 2000, "duration": 1600}]
		comp.accept_packet(pkt)
		if lead._active_member != 1 or partner._kind != "attack":
			failures.append("Composed duo second attack must animate partner independently: " + duo_case[0])
	# 3. Switching between bespoke duo and solo sharing the same lead key ("ugo")
	pkt.revision += 1
	snap.player.name = "Ugo e Cesarini"
	snap.nowMs = 4000
	snap.cues = []
	comp.accept_packet(pkt)
	if comp.fighters.player.companion == null:
		failures.append("Ugo e Cesarini must spawn Cesarini companion")
	pkt.revision += 1
	snap.player.name = "Ugo Verola"
	comp.accept_packet(pkt)
	if comp.fighters.player.companion != null:
		failures.append("Switching from Ugo e Cesarini to Ugo Verola must clear companion despite shared lead key")
	comp.queue_free()

func _test_multi_pack_queue(tree: SceneTree, script, failures: Array[String]) -> void:
	var qscene = script.new()
	tree.root.add_child(qscene)
	await tree.process_frame
	qscene.session = "queue"
	# Simulate a cold web environment where no packs are prepared yet
	qscene._loaded_packs.clear()
	qscene._prepared_packs.clear()
	qscene._meta.fighters.clear()
	qscene._player_key = ""
	qscene._enemy_key = ""
	qscene._player_card = ""
	qscene._enemy_card = ""
	qscene._player_profile_id = ""
	qscene._enemy_profile_id = ""
	var requested: Array[String] = []
	qscene._pack_loader_override = func(pack_id: String) -> void:
		requested.append(pack_id)
	# Probe isolation: preparing ugo_solo must not prepare bespoke ugo; bruno_solo must not prepare michele_bruno
	if not qscene._prepare_pack("ugo_solo") or qscene._prepared_packs.get("ugo", false):
		failures.append("Preparing ugo_solo must not falsely mark full ugo duo pack prepared")
	if not qscene._prepare_pack("bruno_solo") or qscene._prepared_packs.get("michele_bruno", false):
		failures.append("Preparing bruno_solo must not falsely mark michele_bruno prepared")
	# Reset again and stream a 3-pack composed match via accept_packet under cold-web mode:
	# Marco e Bruno (marco + bruno_solo) vs Matteo Iazzetta (matteo)
	qscene._loaded_packs.clear()
	qscene._prepared_packs.clear()
	qscene._meta.fighters.clear()
	qscene._simulate_cold_web = true
	var snap := {
		"player":{"name":"Marco e Bruno","hp":260,"maxHp":260,"attack":56,"defense":34,"speed":32},
		"enemy":{"name":"Matteo Iazzetta","hp":260,"maxHp":260,"attack":61,"defense":30,"speed":44},
		"scene":{"zoneId":"foresta","isBoss":false},
		"playerForm":"base","phase":"normal","turn":1,"luck":0,"skill":{"name":"","cooldown":0},
		"nowMs":0,"paused":false,"outcome":"","cues":[]
	}
	var pkt := {"protocol":1,"type":"snapshot","session":"queue","revision":1,"snapshot":snap}
	if not qscene.accept_packet(pkt):
		failures.append("Cold-web match snapshot must be accepted into multi-pack streaming queue")
	if requested.size() != 1 or requested[0] != "marco":
		failures.append("Pack queue must start streaming the first pack immediately")
	if not qscene._badge.text.contains("1/3"):
		failures.append("Multi-pack queue must display 1/3 progress while streaming")
	# Simulate pack 1 -> pack 2 -> pack 3 completing sequentially
	qscene._complete_pack_load("marco")
	if requested.size() != 2 or requested[1] != "bruno_solo":
		failures.append("Pack queue must advance to second pack (bruno_solo) after marco completes")
	qscene._complete_pack_load("bruno_solo")
	if requested.size() != 3 or requested[2] != "matteo":
		failures.append("Pack queue must advance to third pack (matteo) after bruno_solo completes")
	qscene._complete_pack_load("matteo")
	if qscene._revision != 1 or qscene._player_key != "marco_pasta" or qscene._enemy_key != "matteo":
		failures.append("Completing final queued pack must automatically accept and render the pending match snapshot")
	if qscene.fighters.player.companion == null or qscene.fighters.player.companion.name != "Bruno":
		failures.append("Multi-pack composed duo must spawn Bruno partner after streaming completes")
	qscene.queue_free()

func _test_tactical_stance_and_fx(tree: SceneTree, script, failures: Array[String]) -> void:
	# Verify procedural shader compiles cleanly and exposes all expected uniforms
	var shader := load("res://battle/tactical_stance.gdshader") as Shader
	if shader == null:
		failures.append("tactical_stance.gdshader must exist and load")
	else:
		var uniform_names: Array[String] = []
		for u in shader.get_shader_uniform_list():
			uniform_names.append(str(u.name))
		for expected in ["guard_strength", "telegraph_strength", "counter_flash", "phase_time", "reduced_effects"]:
			if not expected in uniform_names:
				failures.append("tactical_stance.gdshader missing uniform: " + expected)
	var tac = script.new()
	tree.root.add_child(tac)
	await tree.process_frame
	tac.session = "tactical"
	var snap := {
		"player":{"name":"Marco e Bruno","hp":260,"maxHp":260,"attack":56,"defense":34,"speed":32},
		"enemy":{"name":"Matteo Iazzetta","hp":260,"maxHp":260,"attack":61,"defense":30,"speed":44},
		"scene":{"zoneId":"foresta","isBoss":true},
		"playerForm":"base","phase":"normal","turn":3,"luck":0,"skill":{"name":"","cooldown":0},
		"playerGuarding":true,"enemyGuarding":false,"enemyTelegraph":true,
		"nowMs":200,"paused":false,"outcome":"",
		"cues":[
			{"id":1,"kind":"guard","side":"player","at":100,"duration":500},
			{"id":2,"kind":"telegraph","side":"enemy","at":100,"duration":900},
		]
	}
	var pkt := {"protocol":1,"type":"snapshot","session":"tactical","revision":1,"snapshot":snap}
	if not tac.accept_packet(pkt):
		failures.append("Tactical snapshot with guard and boss telegraph must be accepted")
	else:
		if tac._tactical_fx.frame.get("guards", []).size() != 1:
			failures.append("Guard stance must present procedural shield overlay")
		if tac._tactical_fx.frame.get("telegraphs", []).size() != 1:
			failures.append("Boss telegraph must present pulsing crimson danger overlay")
		if tac._badge.text != "⚠ CARICA LETALE":
			failures.append("Boss telegraph must surface warning badge when no higher-priority cue is active")
		var p_mat = tac.fighters.player.sprite.material
		var c_mat = tac.fighters.player.companion.sprite.material
		var e_mat = tac.fighters.enemy.sprite.material
		if not (p_mat is ShaderMaterial) or float(p_mat.get_shader_parameter("guard_strength")) < 0.99:
			failures.append("Guarding fighter must activate tactical_stance guard shader")
		if not (c_mat is ShaderMaterial) or float(c_mat.get_shader_parameter("guard_strength")) < 0.99:
			failures.append("Guarding duo partner must also receive guard stance shader")
		if not (e_mat is ShaderMaterial) or float(e_mat.get_shader_parameter("telegraph_strength")) < 0.99:
			failures.append("Telegraphing boss must activate crimson telegraph shader")
	# Counter flash burst cue
	pkt.revision += 1
	snap.nowMs = 400
	snap.cues = [{"id":3,"kind":"counter","side":"player","at":250,"duration":450}]
	if not tac.accept_packet(pkt):
		failures.append("Counter cue must be accepted")
	else:
		if tac._tactical_fx.frame.get("counters", []).size() != 1 or tac._badge.text != "CONTRATTACCO!":
			failures.append("Counter cue must render burst FX and CONTRATTACCO! badge")
		var p_mat2 = tac.fighters.player.sprite.material
		if not (p_mat2 is ShaderMaterial) or float(p_mat2.get_shader_parameter("counter_flash")) <= 0.1:
			failures.append("Counter cue must drive counter_flash shader uniform")
	# Reduced motion safety
	pkt.revision += 1
	snap.reducedEffects = true
	tac.accept_packet(pkt)
	if not tac._tactical_fx.frame.get("reduced", false) or float(tac.fighters.player.sprite.material.get_shader_parameter("reduced_effects")) < 0.99:
		failures.append("reducedEffects must propagate to tactical FX and shader")
	# Clearing tactical flags restores null material and empty tactical frame
	pkt.revision += 1
	snap.playerGuarding = false
	snap.enemyTelegraph = false
	snap.cues = []
	snap.reducedEffects = false
	tac.accept_packet(pkt)
	if tac.fighters.player.sprite.material != null or tac.fighters.enemy.sprite.material != null or not tac._tactical_fx.frame.is_empty():
		failures.append("Clearing guard/telegraph must restore base materials and clear tactical FX")
	# Michele SSJ3 under guard must preserve original_powered.gdshader!
	pkt.revision += 1
	snap.player.name = "Michele Castaldo"
	snap.playerForm = "ssj3"
	snap.playerGuarding = true
	tac.accept_packet(pkt)
	var m_mat = tac.fighters.player.sprite.material
	if not (m_mat is ShaderMaterial) or m_mat.shader.resource_path != "res://battle/original_powered.gdshader":
		failures.append("Michele SSJ3 must preserve original_powered.gdshader while guarding")
	if tac._tactical_fx.frame.get("guards", []).size() != 1:
		failures.append("Michele SSJ3 must still render procedural shield overlay while guarding")
	# Malformed tactical payloads must be rejected
	for bad_patch in [
		{"playerGuarding": "yes"},
		{"enemyGuarding": 1},
		{"enemyTelegraph": []},
		{"cues": [{"id": 99, "kind": "counter", "at": 0, "duration": 400}]},
	]:
		pkt.revision += 1
		var bad_snap := snap.duplicate(true)
		for k in bad_patch:
			bad_snap[k] = bad_patch[k]
		if tac.accept_packet({"protocol":1,"type":"snapshot","session":"tactical","revision":pkt.revision,"snapshot":bad_snap}):
			failures.append("Malformed tactical payload must be rejected: " + str(bad_patch))
	tac.queue_free()

func _test_vram_lazy_loading_and_eviction(tree: SceneTree, script, failures: Array[String]) -> void:
	var mem = script.new()
	tree.root.add_child(mem)
	await tree.process_frame
	mem.session = "vram"
	# 1. Freshly configured Ugo e Cesarini must load ONLY idle (1 sheet per body, never 11; no run/walk!)
	if mem.fighters.player._textures.size() != 1 or not mem.fighters.player._textures.has("idle"):
		failures.append("Fighter configure must lazy-load only idle action texture, got: " + str(mem.fighters.player._textures.keys()))
	if mem.fighters.player.companion._textures.size() != 1 or not mem.fighters.player.companion._textures.has("idle"):
		failures.append("Companion configure must lazy-load only idle action texture")
	if not mem._effect_textures.is_empty():
		failures.append("Michele 72 MB effects must not be eagerly loaded before Michele uses them")
	# 2. Cycle through many actions on Ugo e Cesarini -> LRU cap must hold <= 3 textures per actor and never load run/walk
	var snap := {
		"player":{"name":"Ugo e Cesarini","hp":410,"maxHp":450,"attack":91,"defense":80,"speed":81},
		"enemy":{"name":"Matteo Iazzetta","hp":260,"maxHp":260,"attack":61,"defense":30,"speed":44},
		"scene":{"zoneId":"foresta","isBoss":false},
		"playerForm":"base","phase":"normal","turn":1,"luck":75,"skill":{"name":"","cooldown":0},
		"nowMs":320,"paused":false,"outcome":"",
		"cues":[{"id":1,"kind":"attack","side":"player","at":0,"duration":1600}]
	}
	var pkt := {"protocol":1,"type":"snapshot","session":"vram","revision":1,"snapshot":snap}
	mem.accept_packet(pkt)
	mem._now = 880
	mem._draw_cues()
	mem._now = 1300
	mem._draw_cues()
	pkt.revision += 1
	snap.nowMs = 1900
	snap.cues = [{"id":2,"kind":"impact","side":"player","at":1800,"duration":600}]
	mem.accept_packet(pkt)
	pkt.revision += 1
	snap.nowMs = 3000
	snap.cues = [{"id":3,"kind":"domain","at":2500,"duration":2500}]
	mem.accept_packet(pkt)
	if mem.fighters.player._textures.size() > 3:
		failures.append("Fighter action LRU must cap cached sheets at <=3, got: " + str(mem.fighters.player._textures.keys()))
	if mem.fighters.player._textures.has("run") or mem.fighters.player._textures.has("walk"):
		failures.append("Burst locomotion must never load unused run/walk sheets")
	# 3. Motion FX ghost textures must clear when not dashing/advancing
	for ghost in mem._motion_fx._ghosts:
		if ghost.texture != null:
			failures.append("Motion FX clear_frame must null hidden ghost textures to release VRAM")
	# 4. Michele effects lazy-load on SSJ3 + evict cleanly when switching away from Michele
	pkt.revision += 1
	snap.player.name = "Michele Castaldo"
	snap.playerForm = "base"
	snap.nowMs = 5500
	snap.cues = []
	mem.accept_packet(pkt)
	if not mem._effect_textures.is_empty():
		failures.append("Michele base idle must not eagerly load 72 MB effect sheets")
	pkt.revision += 1
	snap.playerForm = "ssj3"
	snap.nowMs = 6200
	snap.cues = [{"id":4,"kind":"attack","side":"player","at":5600,"duration":1600}]
	mem.accept_packet(pkt)
	if not mem._effect_textures.has("transformation_aura") or not mem._effect_textures.has("ki_blast"):
		failures.append("Michele SSJ3 attack must lazy-load transformation_aura and ki_blast")
	# Switch to Antonio Marino -> Michele effects evicted, Antonio canine instantiated
	pkt.revision += 1
	snap.player.name = "Antonio Marino"
	snap.playerForm = "base"
	snap.nowMs = 8000
	snap.cues = []
	mem.accept_packet(pkt)
	if not mem._effect_textures.is_empty() or mem._aura.texture != null or mem._blast.texture != null:
		failures.append("Switching away from Michele must evict _effect_textures and clear effect sprites")
	if mem._canine == null:
		failures.append("Antonio Marino must instantiate _canine")
	# Switch away from Antonio -> _canine evicted cleanly
	pkt.revision += 1
	snap.player.name = "Bruno Silvati"
	snap.nowMs = 8500
	mem.accept_packet(pkt)
	if mem._canine != null:
		failures.append("Switching away from Antonio must free _canine to prevent 18.75 MB leak")
	# 5. Arena backdrop cache must keep only the single active stage map
	for z in [["città", false, "normal"], ["foresta", true, "normal"], ["foresta", true, "domain"], ["trono", true, "normal"]]:
		pkt.revision += 1
		snap.scene = {"zoneId": z[0], "isBoss": z[1]}
		snap.phase = z[2]
		mem.accept_packet(pkt)
		if mem._arena._textures.size() != 1:
			failures.append("Arena must keep only 1 active backdrop texture, got: " + str(mem._arena._textures.keys()))
	mem.queue_free()

func _test_special_highlight_and_scale(tree: SceneTree, script, failures: Array[String]) -> void:
	var hl = script.new()
	tree.root.add_child(hl)
	await tree.process_frame
	hl.session = "special-hl"
	var snap := {
		"player":{"name":"Michele Castaldo","hp":220,"maxHp":220,"attack":60,"defense":24,"speed":34},
		"enemy":{"name":"Mario Postongino","hp":240,"maxHp":240,"attack":40,"defense":20,"speed":24},
		"scene":{"zoneId":"foresta","isBoss":false},
		"playerForm":"base","phase":"normal","turn":2,"luck":0,"skill":{"name":"","cooldown":0},
		"nowMs":0,"paused":false,"outcome":"","cues":[]
	}
	var pkt := {"protocol":1,"type":"snapshot","session":"special-hl","revision":1,"snapshot":snap}
	hl.accept_packet(pkt)
	hl.layout_for_size(Vector2(1280, 720))
	var displayed_h: float = hl.fighters.player._base_height * absf(hl.fighters.player.scale.y)
	if displayed_h < 360.0:
		failures.append("Desktop 720p characters must be visibly enlarged (>=360px), got: " + str(displayed_h))
	var atmo: Node2D = hl._arena.get_node_or_null("Atmosphere")
	if atmo == null or atmo.zone_id != "foresta":
		failures.append("Arena must instantiate animated Atmosphere synced to zone_id")
	# Phase 1: Ultimate highlight charge (elapsed 800ms < introMs 2300ms) -> planted, spotlight, zoom, dim Tint
	pkt.revision += 1
	snap.nowMs = 800
	snap.cues = [{"id":50,"kind":"ultimate","side":"player","at":0,"duration":4200,"introMs":2300,"vfx":"burst","accentColor":"#f59e0b","moveName":"Furia Suprema"}]
	if not hl.accept_packet(pkt):
		failures.append("Ultimate cue with introMs must be accepted")
	else:
		if hl.fighters.player.position.distance_to(hl._homes.player) > 0.5:
			failures.append("Caster must remain planted at home during special highlight phase before attacking")
		if hl._tactical_fx.frame.get("highlights", []).size() != 1:
			failures.append("Special highlight phase must emit procedural spotlight highlight FX")
		if hl._arena.get_node("Tint").color.a <= 0.2:
			failures.append("Special highlight phase must dim background via Arena Tint")
		if hl.scale.x <= 1.05:
			failures.append("Special highlight phase must zoom camera onto highlighted caster")
		if hl._title.text != "FURIA SUPREMA":
			failures.append("Special highlight phase must display uppercase moveName title")
	# Phase 2: Post-highlight execution (elapsed 2560ms -> 260ms into 1900ms strike -> grounded supersonic overdrive flash-step!)
	hl._now = 2560
	hl._draw_cues()
	if not hl._tactical_fx.frame.get("highlights", []).is_empty():
		failures.append("Special highlight FX must clear once attack execution begins")
	if hl.fighters.player.position.x <= hl._homes.player.x + 10.0:
		failures.append("Caster must advance into attack after special highlight wait completes")
	if absf(hl.fighters.player.position.y - hl._homes.player.y) > 0.5:
		failures.append("Ultimate overdrive must stay 100% grounded (no goofy airborne meteor float)")
	var visible_ghosts := 0
	for ghost in hl._motion_fx._ghosts:
		if ghost.visible:
			visible_ghosts += 1
	if visible_ghosts < 3:
		failures.append("Ultimate overdrive flash-step must render 3 fading silhouette afterimages, got: " + str(visible_ghosts))
	# Check overdrive impact VFX at strike peak (elapsed 3250ms -> 950ms into 1900ms strike)
	hl._now = 3250
	hl._draw_cues()
	var ult_card_fx: Array = hl._tactical_fx.frame.get("card_fx", [])
	if ult_card_fx.is_empty() or str(ult_card_fx[0].get("archetype", "")) != "ultimate_overdrive":
		failures.append("Ultimate overdrive strike must emit ultimate_overdrive procedural finisher FX")
	# Normal attack & normal non-crit impact must emit crisp attack_fx and hit_fx!
	pkt.revision += 1
	snap.nowMs = 5900
	snap.cues = [
		{"id":54,"kind":"attack","side":"player","at":5000,"duration":1600},
		{"id":55,"kind":"impact","side":"enemy","at":5880,"duration":600},
	]
	hl.accept_packet(pkt)
	if hl._tactical_fx.frame.get("attack_fx", []).is_empty():
		failures.append("Normal attack must emit visible attack_fx (windup glint / swing crescent)")
	if hl._tactical_fx.frame.get("hit_fx", []).is_empty():
		failures.append("Normal non-crit impact must emit visible hit_fx starburst")
	# Malformed introMs must be rejected
	for bad_cue in [
		{"id":51,"kind":"attack","side":"player","at":0,"duration":1600,"introMs":500},
		{"id":52,"kind":"ultimate","side":"player","at":0,"duration":1900,"introMs":-10},
		{"id":53,"kind":"ultimate","side":"player","at":0,"duration":1900,"introMs":1900},
	]:
		pkt.revision += 1
		snap.cues = [bad_cue]
		if hl.accept_packet(pkt):
			failures.append("Malformed introMs cue must be rejected: " + str(bad_cue))
	hl.queue_free()
