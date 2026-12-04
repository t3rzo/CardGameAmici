extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var scene = load("res://live/main.gd").new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "michele"
	var s := {"player":{"name":"Michele Castaldo","hp":120,"maxHp":450,"attack":70,"defense":55,"speed":50},"enemy":{"name":"Matteo Iazzetta","hp":200,"maxHp":260,"attack":61,"defense":30,"speed":44},"playerForm":"base","phase":"normal","turn":0,"luck":0,"skill":{"name":"Scudo","cooldown":0},"nowMs":0,"paused":false,"outcome":"","cues":[]}
	var packet := {"protocol":1,"type":"snapshot","session":"michele","revision":1,"snapshot":s}
	if not scene.accept_packet(packet):
		failures.append("Approved Michele must be accepted as a distinct single actor")
		scene.queue_free()
		return failures
	if scene.fighters.player.companion != null or scene.fighters.player.sprite.position != Vector2.ZERO: failures.append("Michele must have no residual duo partner or sprite offset")
	var base_texture = scene.fighters.player.sprite.texture.atlas
	packet.revision += 1
	s.playerForm = "charging"
	s.nowMs = 2500
	s.cues = [{"id":1,"kind":"transformation","side":"player","at":0,"duration":5000}]
	if not scene.accept_packet(packet): failures.append("Charging snapshot must restore the elapsed five-second transformation")
	if scene.fighters.player._kind != "transformation": failures.append("Charging must animate the awakening rather than reset to idle")
	if not scene._aura.visible: failures.append("Transformation needs the generated aura effect")
	var held_texture = scene.fighters.player.sprite.texture
	packet.revision += 1
	s.paused = true
	scene.accept_packet(packet)
	scene._process(1)
	if scene._now != 2500 or scene.fighters.player.sprite.texture != held_texture: failures.append("Pause must freeze transformation body and effects")
	packet.revision += 1
	s.playerForm = "ssj3"
	s.nowMs = 5000
	s.paused = false
	s.cues = []
	scene.accept_packet(packet)
	if scene._meta.has("michele_original"):
		if scene.fighters.player.sprite.texture.atlas != base_texture or scene.fighters.player.sprite.material == null: failures.append("Original awakening must preserve the approved body and activate its luminous material")
	elif scene.fighters.player.sprite.texture.atlas == base_texture:
		failures.append("Legacy transformation must select its powered atlas")
	if scene.fighters.player._kind != "idle": failures.append("Completed host transformation must recover to idle")
	packet.revision += 1
	s.cues = [{"id":2,"kind":"attack","side":"player","at":5000,"duration":350}]
	s.nowMs = 5180
	scene.accept_packet(packet)
	if scene.fighters.player.position != scene._homes.player: failures.append("SS3 ki blast must fire from home without a melee lunge")
	if not scene._blast.visible: failures.append("SS3 attack must show the generated travelling ki blast")
	if scene._blast.position.y > scene._homes.player.y - 85*scene.fighters.player.scale.y: failures.append("Ki blast must travel at palm/chest height, not below the waist")
	scene._now = 5350
	scene._draw_cues()
	if scene._blast.visible or scene.fighters.player._kind != "idle": failures.append("Ki attack must recover without a lingering projectile")
	for invalid in [null,"ss4",{},[]]:
		packet.revision += 1
		s.playerForm = invalid
		if scene.accept_packet(packet): failures.append("Invalid form must be rejected without changing the accepted actor")
	s.playerForm = "ssj3"
	packet.revision += 1
	s.outcome = "defeat"
	s.player.hp = 0
	s.cues = []
	scene.accept_packet(packet)
	if scene.fighters.player._kind != "defeat" or scene._aura.visible: failures.append("Defeat must settle the transformed body and clear aura")
	packet.revision += 1
	scene.accept_packet(packet)
	if scene.fighters.player._kind != "defeat": failures.append("Repeated form snapshots must not restart idle after defeat")
	scene.queue_free()
	await tree.process_frame
	return failures
