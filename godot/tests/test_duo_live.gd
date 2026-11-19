extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var scene = load("res://live/main.gd").new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "duo-live"
	for view in [Vector2(358,280),Vector2(316,240),Vector2(704,238)]:
		scene.layout_for_size(view)
		var scale_value: float = scene.fighters.player.scale.x
		# Measured silhouette bounds, including Cesarini's rear lunge.
		if scene._homes.player.x-98.5*scale_value < 6: failures.append("The full allied duo must stay inside narrow arenas")
		if scene._homes.enemy.x+64*scene.fighters.enemy.scale.x > view.x-6: failures.append("The enemy must also remain inside narrow arenas")
	scene.layout_for_size(Vector2(1280,720))
	if scene._meta.fighters.ugo.source_route != "higgsfield-seedance_2_5": failures.append("The real renderer must load the approved illustrated duo")
	if scene.fighters.player.sprite.scale != Vector2(0.5,0.5): failures.append("Illustrated textures need one fixed scale in the existing logical coordinates")
	var s := {"player":{"name":"Ugo e Cesarini","hp":410,"maxHp":450,"attack":91,"defense":80,"speed":81},"enemy":{"name":"Matteo Iazzetta","hp":260,"maxHp":260,"attack":61,"defense":30,"speed":44},"phase":"normal","turn":1,"luck":75,"skill":{"name":"","cooldown":0},"nowMs":0,"paused":false,"outcome":"","cues":[{"id":1,"kind":"attack","side":"player","at":0,"duration":1600}]}
	var packet := {"protocol":1,"type":"snapshot","session":"duo-live","revision":1,"snapshot":s}
	if not scene.accept_packet(packet): failures.append("A single duo card snapshot must still be accepted")
	var companion = scene.fighters.player.companion
	var companion_home: Vector2 = companion.global_position
	scene._now = 880
	scene._draw_cues()
	if scene.fighters.player.sprite.texture.region != Rect2(0,960,320,320): failures.append("Ugo punch contact must use illustrated frame18")
	if companion.global_position.distance_to(companion_home) > 0.01: failures.append("Cesarini must stay home during Ugo's attack")
	if scene._duo_fx.frame.get("kind") != "impact" or scene._duo_fx.frame.get("member") != 0: failures.append("Ugo's fist must emit its own impact exactly at contact")
	packet.revision += 1
	s.nowMs = 880
	scene.accept_packet(packet)
	if scene.fighters.player._active_member != 0: failures.append("Repeated host snapshots must not alternate the card again")
	s.nowMs = 2000
	s.cues = [{"id":2,"kind":"attack","side":"player","at":2000,"duration":1600}]
	packet.revision += 1
	scene.accept_packet(packet)
	var ugo_home: Vector2 = scene.fighters.player.sprite.global_position
	scene._now = 2880
	scene._draw_cues()
	if companion._kind != "attack" or companion.sprite.texture.region != Rect2(0,320,320,320): failures.append("The same card's next strike must use Cesarini palm frame6")
	if scene.fighters.player.sprite.global_position.distance_to(ugo_home)>0.01: failures.append("Ugo must stay home during Cesarini's attack")
	if scene._duo_fx.frame.get("member") != 1: failures.append("Cesarini's palm must emit a different impact")
	s.nowMs = 5200
	s.cues = [{"id":3,"kind":"domain","at":4000,"duration":2500}]
	packet.revision += 1
	scene.accept_packet(packet)
	if scene.fighters.player._kind != "domain" or companion._kind != "domain": failures.append("The card's shared domain must animate both bodies")
	s.paused = true
	packet.revision += 1
	scene.accept_packet(packet)
	scene._process(0.5)
	if scene._now != 5200: failures.append("Pause must freeze both bodies and their passive effects")
	s.paused = false
	s.nowMs = 6500
	packet.revision += 1
	scene.accept_packet(packet)
	if scene.fighters.player._kind != "idle" or companion._kind != "idle": failures.append("Both bodies must leave the passive together")
	for result in ["jackpot","miss"]:
		s.nowMs = 10700 if result == "miss" else 7700
		s.cues = [{"id":11 if result == "miss" else 10,"kind":"slot","at":8000 if result == "miss" else 5000,"duration":3000,"reels":[5,5,5],"result":result}]
		packet.revision += 1
		scene.accept_packet(packet)
		var expected := "failure" if result == "miss" else "success"
		if scene.fighters.player._kind != expected or companion._kind != expected: failures.append("Both allies must respond to the same authoritative passive result")
		var response_at: float = scene._pose_cues.player.at
		packet.revision += 1
		scene.accept_packet(packet)
		if scene._pose_cues.player.at != response_at: failures.append("Repeated snapshots must not restart the shared response")
	s.outcome = "defeat"
	s.player.hp = 0
	s.cues = []
	packet.revision += 1
	scene.accept_packet(packet)
	if scene.fighters.player._kind != "defeat" or companion._kind != "defeat": failures.append("A single defeated card must defeat both allies")
	if scene.fighters.size() != 2 or scene.snapshot.player.hp != 0: failures.append("The duo must never add a third combat identity or separate HP")
	s.player.name = "Michele Castaldo"
	s.player.hp = 100
	s.outcome = ""
	packet.revision += 1
	scene.accept_packet(packet)
	if scene.fighters.player.companion != null or scene.fighters.player.sprite.scale != Vector2.ONE: failures.append("Switching card must restore Michele's original sprite profile")
	if not scene._duo_fx.frame.is_empty(): failures.append("Duo effects must not leak onto another card")
	s.player.name = "Michele e Bruno"
	packet.revision += 1
	var michele_profile: Dictionary = scene._meta.fighters.get("duo_michele",{})
	var bruno_profile: Dictionary = scene._meta.fighters.get("duo_bruno",{})
	if michele_profile.is_empty() or bruno_profile.is_empty(): failures.append("The real renderer must load both finished Michele and Bruno profiles")
	scene._meta.fighters.erase("duo_michele")
	scene._meta.fighters.erase("duo_bruno")
	if scene.accept_packet(packet): failures.append("A missing duo pack must leave the arena unavailable")
	if not michele_profile.is_empty() and not bruno_profile.is_empty():
		scene._meta.fighters.duo_michele = michele_profile
		scene._meta.fighters.duo_bruno = bruno_profile
	s.cues = [{"id":20,"kind":"attack","side":"player","at":12000,"duration":1600}]
	s.nowMs = 12000
	if not scene.accept_packet(packet):
		failures.append("The arena must accept Michele and Bruno when both profiles are available")
	else:
		var group = scene.fighters.player
		var bruno = group.companion
		if bruno == null or bruno.name != "Bruno" or group._active_member != 0:
			failures.append("Michele attacks first and Bruno is a separate actor")
		else:
			scene.layout_for_size(Vector2(316,240))
			scene._draw_cues()
			var bounds: Vector2 = group.horizontal_bounds()
			if scene._homes.player.x + bounds.x*group.scale.x < 6:
				failures.append("The two allies must fit in the mobile arena")
			var home: Vector2 = bruno.global_position
			scene._now = 12880
			scene._draw_cues()
			if group.sprite.texture.region != Rect2(640,320,320,320): failures.append("Michele's fist must reach contact on the authored frame")
			if bruno.global_position.distance_to(home) > 0.01: failures.append("Bruno stays planted during Michele's punch")
			s.nowMs = 14000
			s.cues = [{"id":21,"kind":"attack","side":"player","at":14000,"duration":1600}]
			packet.revision += 1
			scene.accept_packet(packet)
			scene._now = 14168
			scene._draw_cues()
			if bruno.global_position.distance_to(home) > 0.01: failures.append("Bruno waits for the first mechanical step")
			for window in [Vector2i(14129,14640),Vector2i(15121,15568)]:
				var poses := {}
				var positions := {}
				for instant in range(window.x,window.y,16):
					scene._now = instant
					scene._draw_cues()
					poses[bruno.sprite.texture.region] = true
					positions[roundi(bruno.global_position.x)] = true
				if poses.size() != 24 or positions.size() < 10:
					failures.append("Bruno's mechanical steps must play intermediate poses and positions in both directions")
			scene._now = 14880
			scene._draw_cues()
			if group._active_member != 1 or bruno._kind != "attack" or bruno.global_position.distance_to(home) < 1:
				failures.append("Bruno moves in separate steps and strikes on the next attack")
			if bruno.sprite.texture.region != Rect2(640,320,320,320): failures.append("Bruno's beak must reach contact on the authored frame")
			var enemy = scene.fighters.enemy
			if group.strike_origin().x >= enemy.global_position.x-20.0*enemy.scale.x:
				failures.append("Bruno's short attack must contact the front of the defender")
			s.player.hp = 0
			s.outcome = "defeat"
			s.nowMs = 2880
			packet.revision += 1
			scene.accept_packet(packet)
			if bruno.global_position.distance_to(home) > 0.01:
				failures.append("Bruno must hold the duo's defeat pose at the shared home position")
			if scene.fighters.size() != 2 or scene.snapshot.player.hp != 0: failures.append("Michele and Bruno share one identity and HP")
	scene.queue_free()
	await tree.process_frame
	return failures
