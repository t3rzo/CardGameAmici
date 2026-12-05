extends SceneTree
var failed := false

func check(value: bool, message: String) -> void:
	if not value:
		push_error(message)
		failed = true

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var scene = load("res://live/main.gd").new()
	root.add_child(scene)
	await process_frame
	check(scene._meta.fighters.michele_base.texture.begins_with("res://assets/battle/michele-original/"),"Live arena must select the original Michele body")
	check(scene._meta.effects.ki_blast.texture.ends_with("/michele-original/fx-projectile.png"),"Live arena must select the bundled original dart")
	scene.session = "original-test"
	var s := {"player":{"name":"Michele Castaldo","hp":1,"maxHp":155,"attack":30,"defense":20,"speed":60},"enemy":{"name":"Matteo Iazzetta","hp":200,"maxHp":260,"attack":61,"defense":30,"speed":44},"playerForm":"base","phase":"normal","turn":1,"luck":0,"skill":{"name":"","cooldown":0},"nowMs":880,"paused":false,"outcome":"","cues":[{"id":1,"kind":"founder","side":"player","at":880,"duration":900}]}
	var packet := {"protocol":1,"type":"snapshot","session":"original-test","revision":1,"snapshot":s}
	check(scene.accept_packet(packet),"Resolved owner-only Fondatore cue must be accepted")
	check(scene.fighters.player._kind == "founder","The live Michele fighter must show the Fondatore pose")
	if scene.get("_founder_cue") is Dictionary:
		check(scene._founder_cue.get("id") == 1,"Fondatore pose must retain the resolved event id")
		packet.revision = 2
		check(scene.accept_packet(packet),"Updated snapshots may repeat the same event")
		check(scene._seen.size() == 1,"Repeated Fondatore event must not replay")
	packet.revision = 3
	packet.snapshot.player.name = "Ugo e Cesarini"
	check(not scene.accept_packet(packet),"A different card must not inherit Fondatore")
	packet.snapshot.player.name = "Michele Castaldo"
	packet.snapshot.cues[0].side = "enemy"
	check(not scene.accept_packet(packet),"Enemy side must not inherit Fondatore")
	packet.revision = 4
	scene._founder_cue = {}
	packet.snapshot.playerForm = "ssj3"
	packet.snapshot.nowMs = 1290
	packet.snapshot.cues = [{"id":9,"kind":"attack","side":"player","at":0,"duration":1600}]
	check(scene.accept_packet(packet),"Powered attack must remain a resolved normal attack")
	check(scene._blast.visible,"Original projectile must still be visible at impact")
	check(scene._blast.texture.get_image().get_used_rect().has_area(),"Original projectile frame must contain visible pixels at impact")
	check(scene.fighters.player.sprite.material is ShaderMaterial,"Risveglio must use the original powered material")
	var region: Rect2 = scene.fighters.player.sprite.texture.region
	check(scene.fighters.player._kind=="attack" and region.position.y==1024 and region.position.x<=512,"Powered palm must remain extended through projectile impact")
	scene.queue_free()
	await process_frame
	print("ORIGINAL_LIVE "+("FAIL" if failed else "PASS"))
	quit(1 if failed else 0)
