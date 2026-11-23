extends RefCounted

func run(tree: SceneTree) -> Array[String]:
	var failures: Array[String] = []
	var scene = load("res://live/main.gd").new()
	tree.root.add_child(scene)
	await tree.process_frame
	scene.session = "cast-live"
	var s := {"player":{"name":"Ugo e Cesarini","hp":410,"maxHp":450,"attack":91,"defense":80,"speed":81},"enemy":{"name":"Mario Postongino","hp":150,"maxHp":150,"attack":34,"defense":16,"speed":24},"phase":"normal","turn":1,"luck":75,"skill":{"name":"","cooldown":0},"nowMs":320,"paused":false,"outcome":"","cues":[{"id":1,"kind":"attack","side":"enemy","at":0,"duration":1600}]}
	var packet := {"protocol":1,"type":"snapshot","session":"cast-live","revision":1,"snapshot":s}
	if not scene.accept_packet(packet): failures.append("Mario's real combat packet must be accepted")
	if scene.fighters.enemy.sprite.scale != Vector2(0.5,0.5): failures.append("Mario must use the new illustrated profile in the main renderer")
	if scene.fighters.enemy._kind != "advance": failures.append("Mario must enter with his own grounded burst instead of the old jog")
	if scene._motion_fx.frame.is_empty(): failures.append("A grounded burst must present its sampled movement trace")
	scene._now = 1300
	scene._draw_cues()
	if scene.fighters.enemy.sprite.flip_h: failures.append("Mario must keep facing the allied card while retreating")
	for view in [Vector2(316,240),Vector2(358,280),Vector2(1280,720)]:
		scene.layout_for_size(view)
		var bounds: Vector2 = scene.fighters.enemy.horizontal_bounds()
		if scene._homes.enemy.x+bounds.y*scene.fighters.enemy.scale.x > view.x-6: failures.append("Mario's full silhouette must fit the narrow arena")
	packet.revision += 1
	s.cues = []
	s.nowMs = 2000
	s.outcome = "victory"
	s.enemy.hp = 0
	scene.accept_packet(packet)
	if scene.fighters.enemy._kind != "defeat" or scene.snapshot.enemy.hp != 0: failures.append("Mario's defeat must preserve the host outcome")
	if not scene._motion_fx.frame.is_empty(): failures.append("Movement traces must clear at the resolved outcome")
	packet.revision += 1
	s.enemy.name = "Matteo Iazzetta"
	s.enemy.hp = 150
	s.outcome = ""
	s.nowMs = 320
	s.cues = [{"id":2,"kind":"attack","side":"enemy","at":0,"duration":1600}]
	if not scene.accept_packet(packet): failures.append("Matteo's live combat packet must be accepted")
	if scene.fighters.enemy._kind != "advance" or not scene.fighters.enemy.sprite.texture.atlas.resource_path.ends_with("/matteo-advance.png"):
		failures.append("Matteo must use his own illustrated approach rather than the legacy running loop")
	scene._now = 1300
	scene._draw_cues()
	if scene.fighters.enemy._kind != "retreat" or scene.fighters.enemy.sprite.flip_h:
		failures.append("Matteo must keep his dedicated backward movement and face his opponent")
	packet.revision += 1
	s.player.name = "Michele Castaldo"
	s.playerForm = "base"
	s.nowMs = 320
	s.cues = [{"id":3,"kind":"attack","side":"player","at":0,"duration":1600}]
	if not scene.accept_packet(packet): failures.append("Michele's live combat packet must be accepted")
	if scene.fighters.player._kind != "advance" or not scene.fighters.player.sprite.texture.atlas.resource_path.ends_with("/advance.png"):
		failures.append("Michele must advance with his own burst atlas without cycling the old footwork")
	scene._now = 880
	scene._draw_cues()
	var contact_end: Vector2 = scene._homes.enemy - Vector2(scene.fighters.player.strike_reach()*scene.fighters.player.scale.x,0)
	if scene.fighters.player.position.distance_to(contact_end) > 0.01:
		failures.append("Michele must reach the target rather than show an attack from his home position")
	scene._now = 1300
	scene._draw_cues()
	if scene.fighters.player._kind != "advance" or scene.fighters.player.sprite.flip_h:
		failures.append("Michele must backstep without reusing his old sideways run")
	scene._now = 1600
	scene._draw_cues()
	if scene.fighters.player.position != scene._homes.player or scene.fighters.player._kind != "idle":
		failures.append("Michele must return to his original position and guard after the attack")
	_check_matteo_gestures(scene,packet,failures)
	scene.queue_free()
	await tree.process_frame
	return failures

func _check_matteo_gestures(scene, packet: Dictionary, failures: Array[String]) -> void:
	var fighter = scene.fighters.enemy
	var attack: Dictionary = fighter._animations.attack
	var beats: Array = attack.get("beat_frames",[])
	if beats.size() != 3 or attack.get("rhythm","") != "three-pats":
		failures.append("Matteo must have three authored pat beats")
		return
	if beats[1] != attack.contact_frame:
		failures.append("The middle pat must match the single authoritative contact")
	packet.revision += 1
	packet.snapshot.nowMs = 640
	packet.snapshot.cues = [{"id":30,"kind":"attack","side":"enemy","at":0,"duration":1600},
		{"id":31,"kind":"impact","side":"player","at":880,"duration":600}]
	if not scene.accept_packet(packet):
		failures.append("Matteo's three-pat attack must accept the ordinary host cue")
		return
	var count: float = attack.frames.size()
	var contact: float = (float(attack.contact_frame)+0.1)/count
	for beat in range(beats.size()):
		var frame_progress: float = (float(beats[beat])+0.25)/count
		var progress: float = frame_progress/contact*0.5 if beat==0 else 0.5+(frame_progress-contact)/(0.999-contact)*0.5
		scene._now = 880.0 if beat==1 else lerpf(640.0,1120.0,progress)
		scene._draw_cues()
		var region: Array = attack.frames[beats[beat]].region
		if fighter.sprite.texture.region != Rect2(region[0],region[1],region[2],region[3]):
			failures.append("A pat must reach its sampled hand pose at beat " + str(beat+1))
		if scene._seen.has(31) != (beat>=1):
			failures.append("Only the host's contact starts the reaction, at the middle pat")
	if scene._seen.keys().count(31) != 1:
		failures.append("The same host impact must not replay for the other pats")
	var idle: Dictionary = fighter._animations.idle
	fighter.play_action_at("idle",(idle.frames.size()/float(idle.fps)+0.8)*1000)
	if fighter._kind!="idle" or not fighter.sprite.texture.atlas.resource_path.ends_with("/matteo-palms.png"):
		failures.append("Matteo's laugh and rubbing-hands gesture must play inside idle")
