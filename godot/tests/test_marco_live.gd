extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var scene = load("res://live/main.gd").new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "marco-live"

	var state := {
		"player":{"name":"Marco Manna","hp":220,"maxHp":220,"attack":48,"defense":28,"speed":30},
		"enemy":{"name":"Mario Postongino","hp":180,"maxHp":180,"attack":34,"defense":16,"speed":24},
		"phase":"normal","playerForm":"base","paused":false,"outcome":"",
		"scene":{"zoneId":"foresta","isBoss":false},"nowMs":100,
		"cues":[]
	}
	var packet := {"protocol":1,"type":"snapshot","session":"marco-live","revision":1,"snapshot":state}
	if not scene.accept_packet(packet):
		failures.append("Marco Manna Phase 1 idle snapshot must be accepted")
		scene.queue_free()
		return failures

	var marco = scene.fighters.player
	if scene._player_key != "marco_pasta" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-pasta-idle.png"):
		failures.append("Phase 1 must start in marco_pasta idle with marco-pasta-idle.png")

	# Phase 1 attack boundary: pre-approach (t=0.04) must stay in idle guard, never flash attack frame 0
	packet.revision += 1
	state.nowMs = 164
	state.cues = [{"id":1,"kind":"attack","side":"player","at":100,"duration":1600}]
	if not scene.accept_packet(packet) or marco._kind != "idle":
		failures.append("Phase 1 pre-approach (t<0.08) must hold idle guard without flashing attack")

	# Phase 1 attack: burst stride advance (marco-pasta-advance.png + motion trails) -> pasta_attack -> reversed advance return
	packet.revision += 1
	state.nowMs = 420
	if not scene.accept_packet(packet) or marco.position.x <= scene._homes.player.x + 10.0:
		failures.append("Phase 1 advance must move Marco smoothly toward the target")
	if marco._kind != "advance" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-pasta-advance.png"):
		failures.append("Phase 1 approach must scrub marco-pasta-advance.png")
	if not scene._motion_fx._ghosts[0].visible:
		failures.append("Phase 1 burst advance must render motion trail afterimages")

	packet.revision += 1
	state.nowMs = 980
	if not scene.accept_packet(packet) or marco._kind != "attack" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-pasta-attack.png"):
		failures.append("Phase 1 attack must sample marco-pasta-attack.png at strike range")
	if marco.position == scene._homes.player:
		failures.append("Phase 1 attack must hold at strike range")

	# Exact return start boundary (t=0.70 -> nowMs = 1220) must enter advance immediately
	packet.revision += 1
	state.nowMs = 1220
	if not scene.accept_packet(packet) or marco._kind != "advance" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-pasta-advance.png"):
		failures.append("Phase 1 return start (t=0.70) must immediately scrub marco-pasta-advance.png")

	# Return stride glide (t ~ 0.84 -> nowMs = 1444)
	packet.revision += 1
	state.nowMs = 1444
	if not scene.accept_packet(packet) or marco._kind != "advance" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-pasta-advance.png"):
		failures.append("Phase 1 return must scrub marco-pasta-advance.png in reverse")

	# Post-return settle boundary (t=0.99 -> nowMs = 1684) must hold advance frame 0 guard, NEVER flash final attack frame
	packet.revision += 1
	state.nowMs = 1684
	var p1_adv_f0: Array = marco._animations.advance.frames[0].region
	if not scene.accept_packet(packet) or marco._kind != "advance" or marco.sprite.texture.region != Rect2(p1_adv_f0[0], p1_adv_f0[1], p1_adv_f0[2], p1_adv_f0[3]):
		failures.append("Phase 1 post-return settle (t=0.98..1.00) must hold standing advance guard and never flash attack")

	# Phase 1 hit: keeps pot + spoon intact via marco-pasta-hit.png
	packet.revision += 1
	state.nowMs = 2250
	state.player.hp = 185
	state.cues = [{"id":2,"kind":"impact","side":"player","at":2000,"duration":600}]
	if not scene.accept_packet(packet) or marco._kind != "hit" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-pasta-hit.png"):
		failures.append("Phase 1 impact must exclusively sample marco-pasta-hit.png")

	# Ira del Murcia transformation sequence: skill_ira_react -> skill_ira_throw (zero idle gap) + spinning pot at frame 8-9
	packet.revision += 1
	state.playerForm = "charging"
	state.nowMs = 3600
	state.cues = [{"id":3,"kind":"marco-ira","side":"player","at":3000,"duration":2950}]
	if not scene.accept_packet(packet) or marco._kind != "skill_ira_react" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-skill-ira-react.png"):
		failures.append("Ira del Murcia first half must sample marco-skill-ira-react.png")
	if scene._title.text != "IRA DEL MURCIA" or scene._pot_projectile.visible:
		failures.append("Ira del Murcia react must display banner and keep projectile hidden before release")

	# Exact boundary into skill_ira_throw (elapsed = 1500ms -> frame 0 of throw, zero idle frames)
	packet.revision += 1
	state.nowMs = 4505
	if not scene.accept_packet(packet) or marco._kind != "skill_ira_throw" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-skill-ira-throw.png"):
		failures.append("Ira del Murcia must chain directly from skill_ira_react into skill_ira_throw with zero idle frames")

	# Projectile flight at frame 8-9 release + mid-flight spin (elapsed = 2250ms -> 750ms into throw)
	packet.revision += 1
	state.nowMs = 5250
	if not scene.accept_packet(packet) or not scene._pot_projectile.visible or absf(scene._pot_projectile.rotation_degrees) < 10.0:
		failures.append("Empty pot projectile must spawn at frame 8-9 and spin toward enemy in flight")

	# Phase 2 permanent transition -> marco_rage -> rage_idle
	packet.revision += 1
	state.playerForm = "rage"
	state.nowMs = 6050
	state.cues = []
	if not scene.accept_packet(packet) or scene._player_key != "marco_rage" or marco._kind != "idle" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-rage-idle.png"):
		failures.append("Post-Ira Phase 2 must permanently switch to marco_rage idle")
	if scene._pot_projectile.visible:
		failures.append("Pot projectile must be hidden after flight completes")

	# Phase 2 approach -> marco-rage-advance.png
	packet.revision += 1
	state.nowMs = 6520
	state.cues = [{"id":4,"kind":"attack","side":"player","at":6200,"duration":1600}]
	if not scene.accept_packet(packet) or marco._kind != "advance" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-rage-advance.png"):
		failures.append("Phase 2 approach must exclusively scrub marco-rage-advance.png")

	# Phase 2 attack -> marco-rage-attack.png
	packet.revision += 1
	state.nowMs = 7080
	if not scene.accept_packet(packet) or marco._kind != "attack" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-rage-attack.png"):
		failures.append("Phase 2 attack must exclusively use marco-rage-attack.png")

	# Phase 2 return -> marco-rage-advance.png
	packet.revision += 1
	state.nowMs = 7544
	if not scene.accept_packet(packet) or marco._kind != "advance" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-rage-advance.png"):
		failures.append("Phase 2 return must exclusively scrub marco-rage-advance.png")

	# Phase 2 post-return settle (t=0.99 -> nowMs = 7784) must hold standing rage advance guard, never flash rage attack
	packet.revision += 1
	state.nowMs = 7784
	var p2_adv_f0: Array = marco._animations.advance.frames[0].region
	if not scene.accept_packet(packet) or marco._kind != "advance" or marco.sprite.texture.region != Rect2(p2_adv_f0[0], p2_adv_f0[1], p2_adv_f0[2], p2_adv_f0[3]):
		failures.append("Phase 2 post-return settle (t=0.98..1.00) must hold standing rage advance guard without flashing rage attack")

	# Phase 2 hit -> marco-rage-hit.png
	packet.revision += 1
	state.nowMs = 8250
	state.player.hp = 120
	state.cues = [{"id":5,"kind":"impact","side":"player","at":8000,"duration":600}]
	if not scene.accept_packet(packet) or marco._kind != "hit" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-rage-hit.png"):
		failures.append("Phase 2 hit must exclusively use marco-rage-hit.png")

	# Phase 2 defeat -> marco-defeat.png frozen on final frame 23
	packet.revision += 1
	state.nowMs = 9000
	state.player.hp = 0
	state.cues = []
	state.outcome = "defeat"
	if not scene.accept_packet(packet) or marco._kind != "defeat" or not marco.sprite.texture.atlas.resource_path.ends_with("/marco-defeat.png"):
		failures.append("Defeat must select marco-defeat.png")
	marco.play_action_at("defeat", 2500)
	var last: Array = marco._animations.defeat.frames[-1].region
	if marco.sprite.texture.region != Rect2(last[0], last[1], last[2], last[3]):
		failures.append("Defeat must freeze permanently on final frame 23")

	# Phase 1 defeat fallback -> white flash + tumbling pot
	var scene_p1 = load("res://live/main.gd").new()
	tree.root.add_child(scene_p1)
	await tree.process_frame
	scene_p1.session = "marco-p1-ko"
	var p1_state := {
		"player":{"name":"Marco Manna","hp":100,"maxHp":220,"attack":48,"defense":28,"speed":30},
		"enemy":{"name":"Mario Postongino","hp":180,"maxHp":180,"attack":34,"defense":16,"speed":24},
		"phase":"normal","playerForm":"base","paused":false,"outcome":"",
		"scene":{"zoneId":"foresta","isBoss":false},"nowMs":100,"cues":[]
	}
	scene_p1.accept_packet({"protocol":1,"type":"snapshot","session":"marco-p1-ko","revision":1,"snapshot":p1_state})
	p1_state.player.hp = 0
	p1_state.outcome = "defeat"
	p1_state.nowMs = 200
	scene_p1.accept_packet({"protocol":1,"type":"snapshot","session":"marco-p1-ko","revision":2,"snapshot":p1_state})
	if scene_p1.fighters.player._kind != "defeat" or not scene_p1._pot_projectile.visible or scene_p1.fighters.player.sprite.modulate.r <= 1.5:
		failures.append("Phase 1 KO fallback must flash white, tumble the empty pot, and play defeat")

	# Invalid form / cue rejection
	p1_state.playerForm = "ssj3"
	if scene_p1.accept_packet({"protocol":1,"type":"snapshot","session":"marco-p1-ko","revision":3,"snapshot":p1_state}):
		failures.append("Marco Manna must reject Michele's ssj3 form")

	scene.queue_free()
	scene_p1.queue_free()
	await tree.process_frame
	return failures
