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
	scene.queue_free()
	await tree.process_frame
	return failures
