extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var scene = load("res://live/main.gd").new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "antonio-live"
	var state := {
		"player":{"name":"Antonio Marino","hp":205,"maxHp":205,"attack":54,"defense":32,"speed":32},
		"enemy":{"name":"Mario Postongino","hp":150,"maxHp":150,"attack":34,"defense":16,"speed":24},
		"phase":"normal","playerForm":"base","canineActive":false,"paused":false,"outcome":"",
		"scene":{"zoneId":"foresta","isBoss":false},"nowMs":980,
		"cues":[{"id":1,"kind":"attack","side":"player","at":100,"duration":1600}]
	}
	var packet := {"protocol":1,"type":"snapshot","session":"antonio-live","revision":1,"snapshot":state}
	if not scene.accept_packet(packet):
		failures.append("Antonio's normal attack must accept a player snapshot")
		scene.queue_free()
		return failures
	if scene.fighters.player._kind != "attack" or scene._canine.visible or scene.fighters.player.position == scene._homes.player:
		failures.append("Base Antonio must advance and punch alone")

	packet.revision += 1
	state.nowMs = 3300
	state.player.hp = 71
	state.cues = [{"id":2,"kind":"canine-entry","side":"player","at":2100,"duration":3000}]
	if not scene.accept_packet(packet) or scene.fighters.player._kind != "rinforzi" or scene._canine.visible:
		failures.append("Rinforzi must use the composite entry without showing a second dog")

	packet.revision += 1
	state.nowMs = 5100
	state.canineActive = true
	state.cues = []
	if not scene.accept_packet(packet) or not scene._canine.visible or scene.fighters.player._kind != "reinforced":
		failures.append("Active Rinforzi must leave the dog and Antonio's grimace visible at home")
	var dog_home: Vector2 = scene._canine.position

	packet.revision += 1
	state.nowMs = 6080
	state.canineActive = false
	state.cues = [{"id":3,"kind":"attack","side":"player","at":5200,"duration":1600,"passive":"rinforzi-canini"}]
	if not scene.accept_packet(packet) or scene._canine._kind != "attack" or not scene._canine.visible:
		failures.append("The final reinforced strike must still be sampled from the host's attack marker")
	if scene.fighters.player.position != scene._homes.player or scene.fighters.player._kind != "reinforced" or scene._canine.position.distance_to(dog_home) < 1.0:
		failures.append("Only the dog must travel on a reinforced strike")
	var region: Array = scene._canine._animations.attack.frames[scene._canine._animations.attack.contact_frame].region
	if scene._canine.sprite.texture.region != Rect2(region[0],region[1],region[2],region[3]):
		failures.append("The dog's visible contact must match the host attack contact")

	packet.revision += 1
	state.nowMs = 6900
	state.cues = []
	if not scene.accept_packet(packet) or scene._canine.visible or scene.fighters.player._kind != "idle":
		failures.append("Spent Rinforzi must return to Antonio's idle and hide the dog")
	var antonio = scene.fighters.player
	var idle: Dictionary = antonio._animations.idle
	var duration_ms: float = idle.frames.size() * 1000.0 / float(idle.fps)
	if not idle.loop or duration_ms < 7500 or duration_ms > 8500:
		failures.append("Antonio must sample one continuous idle of about eight seconds")
	antonio.play_action_at("idle",0)
	var first_region: Rect2 = antonio.sprite.texture.region
	antonio.play_action_at("idle",500)
	var early_region: Rect2 = antonio.sprite.texture.region
	antonio.play_action_at("idle",2000)
	if early_region == first_region or antonio.sprite.texture.region == early_region:
		failures.append("Antonio must change poses while waiting without the phone")
	antonio.play_action_at("idle",duration_ms + 500)
	if antonio.sprite.texture.region != early_region:
		failures.append("Antonio's idle must repeat after the full animation")

	packet.revision += 1
	state.nowMs = 7750
	state.player.hp = 19
	state.cues = [{"id":4,"kind":"impact","side":"player","at":7500,"duration":600}]
	if not scene.accept_packet(packet) or antonio._kind != "hit" or not antonio.sprite.texture.atlas.resource_path.ends_with("/antonio-hit.png"):
		failures.append("A host impact must sample Antonio's own hit frames")
	packet.revision += 1
	state.nowMs = 8200
	state.player.hp = 0
	state.cues = []
	state.outcome = "defeat"
	if not scene.accept_packet(packet) or antonio._kind != "defeat" or not antonio.sprite.texture.atlas.resource_path.ends_with("/antonio-defeat.png"):
		failures.append("Defeat must select Antonio's own KO sequence")
	antonio.play_action_at("defeat",2500)
	var last: Array = antonio._animations.defeat.frames[-1].region
	if antonio.sprite.texture.region != Rect2(last[0],last[1],last[2],last[3]) or scene._canine.visible:
		failures.append("Antonio must hold the final KO pose alone")

	packet.revision += 1
	state.cues = [{"id":5,"kind":"canine-entry","side":"enemy","at":8200,"duration":3000}]
	if scene.accept_packet(packet): failures.append("The enemy cannot emit an Antonio entry")
	state.player.name = "Michele Castaldo"
	state.erase("canineActive")
	state.cues = [{"id":6,"kind":"attack","side":"player","at":8200,"duration":1600,"passive":"rinforzi-canini"}]
	if scene.accept_packet(packet): failures.append("Another character cannot emit Antonio's dog strike")
	scene.queue_free()
	await tree.process_frame
	return failures
