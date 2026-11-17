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
	scene.queue_free()
	await tree.process_frame
	return failures
