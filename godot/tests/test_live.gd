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
	if scene.video.is_playing(): failures.append("Late join must not restart the domain video")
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
	if resumed.fighters.player.sprite.texture.region.position.x != meta.fighters.ugo.animations.attack.frames[5].region[0]: failures.append("Reconnect must restore the elapsed attack pose instead of replaying frame zero")
	resumed.queue_free()
	var opening = script.new()
	tree.root.add_child(opening)
	await tree.process_frame
	opening.session = "opening"
	resume_packet.session = "opening"
	resume_packet.snapshot.nowMs = 50
	resume_packet.snapshot.cues = [{"id":9,"kind":"domain","at":0,"duration":2500}]
	opening.accept_packet(resume_packet)
	if opening.video.is_playing(): failures.append("First snapshot must not replay even a near-start historical domain video")
	opening.queue_free()
	scene.queue_free()
	await tree.process_frame
	return failures
