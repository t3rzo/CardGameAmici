extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var scene = load("res://live/main.gd").new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "passive"
	var s := {"player":{"name":"Michele Castaldo","hp":100,"maxHp":155,"attack":30,"defense":20,"speed":60},"enemy":{"name":"Matteo Iazzetta","hp":200,"maxHp":260,"attack":61,"defense":30,"speed":44},"playerForm":"base","phase":"normal","turn":0,"luck":0,"skill":{"name":"Scudo","cooldown":0},"nowMs":180,"paused":false,"outcome":"","cues":[{"id":1,"kind":"attack","side":"player","at":0,"duration":350,"passive":"michele-il-terzo"}]}
	var packet := {"protocol":1,"type":"snapshot","session":"passive","revision":1,"snapshot":s}
	for form in ["base","ssj3"]:
		s.playerForm = form
		s.cues[0].id += 1
		packet.revision += 1
		if not scene.accept_packet(packet): failures.append("Il terzo cue must be accepted in both Michele forms")
		if scene.fighters.player._kind != "kamehameha": failures.append("Il Terzo must select its dedicated body action")
		if scene.fighters.player.position != scene._homes.player: failures.append("Kamehameha must stay planted without melee travel")
		if not scene._beam.visible or scene._blast.visible: failures.append("Kamehameha needs the connected beam, without the ordinary ki projectile")
		if scene._meta.has("michele_original"):
			if scene._beam.scale != scene.fighters.player.scale*0.7: failures.append("Original pressure rings must keep their intended scale")
			if scene._beam_tail.visible: failures.append("Original Il Terzo must not stretch a beam shaft")
			var contact: Vector2 = scene._homes.enemy+Vector2(0,-85)*scene.fighters.enemy.scale
			if scene._beam.position.distance_to(contact)>0.01: failures.append("Pressure rings must arrive at the resolved hit time")
			if not scene._beam.texture.get_image().get_used_rect().has_area(): failures.append("Pressure rings must contain visible pixels at impact")
		else:
			if scene._beam.scale != scene.fighters.player.scale: failures.append("Emitter must keep a round silhouette instead of stretching across the arena")
			if not scene._beam_tail.visible: failures.append("Only the separate beam shaft must extend to the target")
			var release_origin: Vector2 = scene._homes.player + Vector2(38,-86)*scene.fighters.player.scale
			if scene._beam.position.distance_to(release_origin) > 0.01: failures.append("Beam origin must be attached to the firing palms")
		var saved_kind: String = scene.fighters.player._kind
		packet.revision += 1
		scene.accept_packet(packet)
		if scene.fighters.player._kind != saved_kind or scene._now != 180: failures.append("Duplicate snapshots must sample the same pose without restarting")
		var texture = scene.fighters.player.sprite.texture
		packet.revision += 1
		s.paused = true
		scene.accept_packet(packet)
		scene._process(1)
		if scene._now != 180 or scene.fighters.player.sprite.texture != texture: failures.append("Pause must freeze passive pose and beam together")
		s.paused = false
		scene._now = 350
		scene._draw_cues()
		if scene._beam.visible or scene._beam_tail.visible or scene.fighters.player._kind != "idle": failures.append("Kamehameha must fully recover to guard with no lingering beam")
	# A normal attack and a non-offensive skill never select the passive pose.
	for kind in ["attack","skill"]:
		s.cues = [{"id":20 if kind == "attack" else 21,"kind":kind,"side":"player","at":0,"duration":350}]
		packet.revision += 1
		scene.accept_packet(packet)
		if scene.fighters.player._kind != kind or scene._beam.visible: failures.append("Ordinary actions must keep their own animation")
	s.cues = [{"id":30,"kind":"attack","side":"player","at":0,"duration":350,"passive":"michele-il-terzo"}]
	for invalid in ["unknown",true,{},null]:
		s.cues[0].passive = invalid
		packet.revision += 1
		if scene.accept_packet(packet): failures.append("Invalid passive must be rejected")
	s.cues[0].passive = "michele-il-terzo"
	s.cues[0].side = "enemy"
	packet.revision += 1
	if scene.accept_packet(packet): failures.append("Enemy must not trigger Michele's passive sprite")
	s.cues[0].side = "player"
	s.cues[0].kind = "skill"
	packet.revision += 1
	if scene.accept_packet(packet): failures.append("Non-damaging skill must not trigger Il terzo")
	s.cues[0].kind = "attack"
	s.player.name = "Ugo e Cesarini"
	s.playerForm = "base"
	packet.revision += 1
	if scene.accept_packet(packet): failures.append("Other cards must not inherit Michele's animation")
	s.player.name = "Michele Castaldo"
	s.enemy.hp = 0
	s.outcome = "victory"
	s.cues[0].id = 40
	packet.revision += 1
	if not scene.accept_packet(packet): failures.append("Lethal empowered hit must retain its presentation cue")
	if scene.fighters.enemy._kind != "defeat" or not scene._beam.visible: failures.append("Lethal beam must coexist with the final enemy defeat")
	scene._now = 350
	scene._draw_cues()
	if scene._beam.visible or scene.fighters.enemy._kind != "defeat": failures.append("Lethal effect must clear while defeat remains held")
	scene.queue_free()
	await tree.process_frame
	return failures
